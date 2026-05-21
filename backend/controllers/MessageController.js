import messageModel from "../models/messageModel.js";
import { redisClient } from "../config/redisClient.js";
import userModel from "../models/userModel.js";
import { v2 as cloudinary } from "cloudinary";
import mongoose from "mongoose";
import { SOCKET_EVENTS } from "../constants/socketEvents.js";

const getLatestVisibleMessageForUser = async (userId, friendId) => {
  return messageModel
    .findOne({
      $or: [
        { sender: userId, receiver: friendId, deletedBySender: false },
        { sender: friendId, receiver: userId, deletedByReceiver: false },
      ],
    })
    .sort({ createdAt: -1 })
    .lean();
};

const upsertLastMessageCache = async (userId, friendId, message) => {
  if (!message) {
    await redisClient.hDel(`user:${userId}:lastMessage`, friendId.toString());
    return null;
  }

  const payload = {
    content: message.content || "",
    image: message.image || "",
    timestamp: new Date(message.createdAt || message.timestamp || Date.now()).toISOString(),
  };

  await redisClient.hSet(
    `user:${userId}:lastMessage`,
    friendId.toString(),
    JSON.stringify(payload)
  );

  return payload;
};

const getUnreadCountForFriend = async (userId, friendId) => {
  const unreadCount = await redisClient.hGet(
    `user:${userId.toString()}:unreadCounts`,
    friendId.toString()
  );

  return parseInt(unreadCount, 10) || 0;
};

const emitLastMessageUpdate = (io, userId, friendId, payload, unreadCount) => {
  io.to(userId.toString()).emit(SOCKET_EVENTS.UPDATE_LAST_MESSAGE, {
    friendId: friendId.toString(),
    content: payload?.content || "No messages yet",
    image: payload?.image || "",
    timestamp: payload?.timestamp || new Date().toISOString(),
    isCurrentlyViewing: true,
    unreadCount,
  });
};

const getMessages = async (req, res) => {
  const { friendId } = req.params;
  const userId = req.user._id;
  console.log(req.query);
  
  if (!friendId) {
    return res.status(400).json({
      success: false,
      message: "Friend ID is required"
    });
  }
  
  if (!mongoose.Types.ObjectId.isValid(friendId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid friend ID format"
    });
  }

  try {
    // Check if both users exist
    const user = await userModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    const friend = await userModel.findById(friendId);
    if (!friend) {
      return res.status(404).json({
        success: false,
        message: "Friend not found"
      });
    }

    // Check if user blocked friend
    if (user.blockedUsers.includes(friendId)) {
      return res.status(403).json({
        success: false,
        message: "You have blocked this user",
      });
    }

    // Check if friend blocked user
    if (friend.blockedUsers.includes(userId)) {
      return res.status(403).json({
        success: false,
        message: "You are blocked by this user",
      });
    }

    // Check if both are friends
    if (!user.friends.includes(friendId) || !friend.friends.includes(userId)) {
      return res.status(403).json({
        success: false,
        message: "You can only view messages with friends",
      });
    }

    // Parse integers and clamp values
    let page = parseInt(req.query.page) || 1;
    let limit = parseInt(req.query.limit) || 20;
    page = Math.max(page, 1);

    const messages = await messageModel
      .find({
        $or: [
          { sender: userId, receiver: friendId, deletedBySender: false },
          { sender: friendId, receiver: userId, deletedByReceiver: false },
        ],
      })
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit) // safe: never negative
      .limit(limit)
      .lean();

    res.status(200).json({
      success: true,
      messages: messages.reverse(),
    });
  } catch (error) {
    console.error("Error fetching messages:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch messages",
    });
  }
};

const sendMessage = async (req, res) => {
  const io = req.app.get("io");
  const { receiverId, content } = req.body || {};
  const senderId = req.user._id;

  let imageUrl = null;

  try {
    if (!receiverId) {
      return res.status(400).json({
        success: false,
        message: "Receiver ID is required"
      });
    }
    
    if (!mongoose.Types.ObjectId.isValid(receiverId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid receiver ID format"
      });
    }
    
    // Check if sender exists
    const sender = await userModel.findById(senderId);
    if (!sender) {
      return res.status(404).json({
        success: false,
        message: "Sender not found"
      });
    }
    
    // Check receiver existence
    const receiver = await userModel.findById(receiverId);
    if (!receiver) {
      return res
        .status(404)
        .json({ success: false, message: "Receiver not found" });
    }

    // Check if receiver blocked sender
    if (receiver.blockedUsers.includes(senderId)) {
      return res.status(403).json({
        success: false,
        message: "You are blocked by this user",
      });
    }

    // Check if sender blocked receiver
    if (sender.blockedUsers.includes(receiverId)) {
      return res.status(403).json({
        success: false,
        message: "You have blocked this user",
      });
    }

    // Check if both are friends
    if (!sender.friends.includes(receiverId) || !receiver.friends.includes(senderId)) {
      return res.status(403).json({
        success: false,
        message: "You can only send messages to friends",
      });
    }

    // Upload image if provided
    if (req.file) {
      const result = await cloudinary.uploader.upload(req.file.path, {
        resource_type: "image",
        folder: "messageImages",
      });
      imageUrl = result.secure_url;
    }

    if (!receiverId || (!content && !imageUrl)) {
      return res.status(400).json({
        success: false,
        message: "Receiver ID and content or image are required",
      });
    }

    // Create new message
    const newMessage = await messageModel.create({
      sender: senderId,
      receiver: receiverId,
      content,
      image: imageUrl,
    });
    // Use the DB-created timestamp as the single canonical timestamp (ISO string)
    const canonicalTimestamp = newMessage.createdAt
      ? new Date(newMessage.createdAt).toISOString()
      : new Date().toISOString();

    // Create the message data for emitting the event
    const messageData = {
      ...newMessage.toObject(),
      timestamp: canonicalTimestamp,
    };
    // Emit the new message event to both sender and receiver rooms
    io.to(receiverId.toString()).emit(SOCKET_EVENTS.NEW_MESSAGE, messageData);
    io.to(senderId.toString()).emit(SOCKET_EVENTS.NEW_MESSAGE, messageData);
    console.log("Emitted newMessage to rooms:", receiverId, senderId);
    
    console.log("Saved message and emitted NEW_MESSAGE to rooms:", receiverId, senderId);

    // Respond immediately to reduce API latency. Redis/cache updates and UPDATE_LAST_MESSAGE
    // emits are performed in the background so the request doesn't wait for them.
    res.status(201).json({ success: true, message: newMessage });

    // Background async work: update unread counts, last-message cache, and emit UPDATE_LAST_MESSAGE
    (async () => {
      try {
        // Fetch receiver active chat and unread count in parallel
        const [activeChat, currentUnread] = await Promise.all([
          redisClient.get(`user:${receiverId}:activeChat`),
          redisClient.hGet(`user:${receiverId}:unreadCounts`, senderId.toString()),
        ]);

        const isReceiverViewingChat = activeChat === senderId.toString();

        const receiverUnreadCount = isReceiverViewingChat
          ? 0
          : (parseInt(currentUnread, 10) || 0) + 1;

        const senderUnreadCount = await getUnreadCountForFriend(senderId, receiverId);

        // Update unread count only when receiver is not actively viewing
        if (!isReceiverViewingChat) {
          await redisClient.hSet(
            `user:${receiverId}:unreadCounts`,
            senderId.toString(),
            receiverUnreadCount.toString()
          );
          console.log(`📈 User ${receiverId} not viewing - incremented unread to ${receiverUnreadCount}`);
        }

        const serializedLastMessage = JSON.stringify({
          content: content || "",
          image: imageUrl || "",
          timestamp: canonicalTimestamp,
        });

        // Update last-message cache for both users in parallel
        await Promise.all([
          redisClient.hSet(`user:${receiverId}:lastMessage`, senderId.toString(), serializedLastMessage),
          redisClient.hSet(`user:${senderId}:lastMessage`, receiverId.toString(), serializedLastMessage),
        ]);

        // Emit UPDATE_LAST_MESSAGE to both users
        io.to(receiverId.toString()).emit(SOCKET_EVENTS.UPDATE_LAST_MESSAGE, {
          friendId: senderId.toString(),
          content: content || "",
          image: imageUrl || "",
          timestamp: canonicalTimestamp,
          isCurrentlyViewing: isReceiverViewingChat,
          unreadCount: receiverUnreadCount,
        });

        io.to(senderId.toString()).emit(SOCKET_EVENTS.UPDATE_LAST_MESSAGE, {
          friendId: receiverId.toString(),
          content: content || "",
          image: imageUrl || "",
          timestamp: canonicalTimestamp,
          isCurrentlyViewing: true,
          unreadCount: senderUnreadCount,
        });

        console.log(`Updated last message cache and emitted updates for ${receiverId} <-> ${senderId}`);
      } catch (bgErr) {
        console.error("Background cache/update failed for sendMessage:", bgErr);
      }
    })();
  } catch (error) {
    console.error("Error sending message:", error);
    return res
      .status(500)
      .json({ success: false, message: "Failed to send message" });
  }
};

const markMessagesAsRead = async (req, res) => {
  try {
    const io = req.app.get("io");
    const { friendId } = req.body || {};
    const userId = req.user._id;
    
    if (!friendId) {
      return res.status(400).json({
        success: false,
        message: "Friend ID is required"
      });
    }
    
    if (!mongoose.Types.ObjectId.isValid(friendId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid friend ID format"
      });
    }

    // Check if both users exist
    const user = await userModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    const friend = await userModel.findById(friendId);
    if (!friend) {
      return res.status(404).json({
        success: false,
        message: "Friend not found"
      });
    }

    // Check if both are friends
    if (!user.friends.includes(friendId) || !friend.friends.includes(userId)) {
      return res.status(403).json({
        success: false,
        message: "You can only mark messages as read from friends",
      });
    }

    // Mark messages as read
    await messageModel.updateMany(
      { sender: friendId, receiver: userId, isRead: false },
      { $set: { isRead: true } }
    );

    io.to(friendId).emit(SOCKET_EVENTS.MESSAGES_READ, { friendId, userId });
    
    
    //clear in redis all of that friend count
    await redisClient.hDel(`user:${userId}:unreadCounts`, friendId.toString());

    console.log(
      `Marked messages as read from ${friendId} to ${userId} and notified in room`
    );
    

    return res.json({ success: true });
  } catch (err) {
    console.error("Error marking messages as read:", err);
    return res
      .status(500)
      .json({ success: false, message: "Failed to mark messages as read" });
  }
};

const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.body || {};
    const userId = req.user._id;
    
    if (!messageId) {
      return res.status(400).json({
        success: false,
        message: "Message ID is required"
      });
    }
    
    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID format"
      });
    }
    
    console.log("Deleting message with ID:", messageId);
    const io = req.app.get("io");

    // Find the message first
    const message = await messageModel.findById(messageId);
    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    // Check if user is the sender of the message BEFORE deleting
    if (message.sender.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "You can only delete your own messages",
      });
    }

    // Now delete the message after authorization check
    const deletedMessage = await messageModel.findByIdAndDelete(messageId);
    const senderId = deletedMessage.sender.toString();
    const receiverId = deletedMessage.receiver.toString();

    console.log("Message deleted:", deletedMessage);
    io.to(receiverId).emit(SOCKET_EVENTS.MESSAGE_DELETED, {
      messageId,
      sender: deletedMessage.sender,
      receiver: deletedMessage.receiver,
    });

    // Respond immediately to the client to reduce latency. Background tasks
    // (Redis/unread count updates, last-message cache rebuild, and UPDATE_LAST_MESSAGE
    // emits) run asynchronously and errors are logged.
    res.status(200).json({ success: true });

    (async () => {
      try {
        // If the deleted message was unread, reduce the receiver's unread count
        if (!deletedMessage.isRead) {
          const unreadCountKey = `user:${receiverId}:unreadCounts`;
          const currentUnreadCount = await redisClient.hGet(unreadCountKey, senderId);

          const nextUnreadCount = Math.max((parseInt(currentUnreadCount, 10) || 1) - 1, 0);

          if (nextUnreadCount === 0) {
            await redisClient.hDel(unreadCountKey, senderId);
          } else {
            await redisClient.hSet(unreadCountKey, senderId, nextUnreadCount.toString());
          }
        }

        const senderUnreadCount = await getUnreadCountForFriend(senderId, receiverId);
        const receiverUnreadCount = await getUnreadCountForFriend(receiverId, senderId);

        // Rebuild and sync Redis last-message cache for both users after deletion.
        const [latestForSender, latestForReceiver] = await Promise.all([
          getLatestVisibleMessageForUser(senderId, receiverId),
          getLatestVisibleMessageForUser(receiverId, senderId),
        ]);

        const [senderPayload, receiverPayload] = await Promise.all([
          upsertLastMessageCache(senderId, receiverId, latestForSender),
          upsertLastMessageCache(receiverId, senderId, latestForReceiver),
        ]);

        emitLastMessageUpdate(io, senderId, receiverId, senderPayload, senderUnreadCount);
        emitLastMessageUpdate(io, receiverId, senderId, receiverPayload, receiverUnreadCount);
      } catch (bgErr) {
        console.error("Background update failed for deleteMessage:", bgErr);
      }
    })();

    return;
  } catch (error) {
    console.error("Error deleting message:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete message",
    });
  }
};

const editMessage = async (req, res) => {
  const { messageId, content } = req.body || {};
  const userId = req.user._id;
  
  try {
    if (!messageId) {
      return res.status(400).json({
        success: false,
        message: "Message ID is required"
      });
    }
    
    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID format"
      });
    }
    
    // Find the message first
    const message = await messageModel.findById(messageId);
    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    // Check if user is the sender BEFORE updating
    if (message.sender.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "You can only edit your own messages",
      });
    }
    
    const updatedMessage = await messageModel.findByIdAndUpdate(
      messageId,
      { content },
      { new: true }
    );
    
    res.status(200).json({
      success: true,
      updatedMessage,
    });
  } catch (error) {
    console.error("Error updating message:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update message",
    });
  }
};

const clearChat = async (req, res) => {
  const { friendId } = req.body || {};
  const userId = req.user._id;

  try {
    if (!friendId) {
      return res.status(400).json({
        success: false,
        message: "Friend ID is required"
      });
    }
    
    if (!mongoose.Types.ObjectId.isValid(friendId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid friend ID format"
      });
    }

    // Check if both users exist
    const user = await userModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    const friend = await userModel.findById(friendId);
    if (!friend) {
      return res.status(404).json({
        success: false,
        message: "Friend not found"
      });
    }

    // Check if both are friends
    if (!user.friends.includes(friendId) || !friend.friends.includes(userId)) {
      return res.status(403).json({
        success: false,
        message: "You can only clear chats with friends",
      });
    }
    
    console.log("Clearing chat between user:", userId, "and friend:", friendId);
    const io = req.app.get("io");
    await messageModel.updateMany(
      { sender: userId, receiver: friendId },
      { $set: { deletedBySender: true } }
    );
    await messageModel.updateMany(
      { sender: friendId, receiver: userId },
      { $set: { deletedByReceiver: true } }
    );

    (async () => {
  try {
    await Promise.all([
      redisClient.hDel(`user:${userId}:unreadCounts`, friendId.toString()),
      redisClient.hDel(`user:${userId}:lastMessage`, friendId.toString())
    ]);
  } catch (err) {
    console.error("Redis cleanup failed:", err);
  }
 })();
  
    return res.status(200).json({
      success: true,
      message: "Chat cleared successfully",
    });
  } catch (error) {
    console.error("Error clearing chat:", error);
    res.status(500).json({
      success: false,
      message: "Failed to clear chat",
    });
  }
};

const getLastMessage = async (req, res) => {
  try {
    const userId = req.user._id;
    const user = await userModel.findById(userId).select("friends").lean();
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    
    console.log("Fetching all unread counts and last messages from Redis");
    const unreadCountKey = `user:${userId}:unreadCounts`;
    
    
    const unreadCounts = {};
    const allLastMessages = {};
    

    const [allCounts, rawLastMessages] = await Promise.all([
      redisClient.hGetAll(unreadCountKey),
      redisClient.hGetAll(`user:${userId}:lastMessage`)
    ]);

    for (const [friendId, serializedMessage] of Object.entries(rawLastMessages || {})) {
      try {
        const parsed = JSON.parse(serializedMessage);
        if (parsed && typeof parsed === "object") {
          allLastMessages[friendId] = {
            content: parsed.content || "",
            image: parsed.image || "",
            timestamp: parsed.timestamp || null,
          };
        }
      } catch (parseError) {
        console.error(`Failed to parse lastMessage cache for friend ${friendId}:`, parseError);
      }
    }

    console.log("All last messages fetched:", allLastMessages);
    
    // Convert string counts to integers
    for (const [friendId, countStr] of Object.entries(allCounts)) {
      unreadCounts[friendId] = parseInt(countStr, 10) || 0;
    }

    return res.json({
      success: true,
      unreadCounts,
      lastMessages: allLastMessages,
    });
  } catch (error) {
    console.error("Error fetching last message from Redis:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch last message",
    });
  }
};

export {
  getMessages,
  sendMessage,
  markMessagesAsRead,
  deleteMessage,
  editMessage,
  clearChat,
  getLastMessage,
};
