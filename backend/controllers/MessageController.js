import messageModel from "../models/messageModel.js";
import { redisClient } from "../config/redisClient.js";
import userModel from "../models/userModel.js";
import { v2 as cloudinary } from "cloudinary";
import mongoose from "mongoose";
import { SOCKET_EVENTS } from "../constants/socketEvents.js";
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
    // Create the message data for emitting the event
    const messageData = {
      ...newMessage.toObject(),
      timestamp: new Date(),
    };
    // Emit the new message event to both sender and receiver rooms
    io.to(receiverId.toString()).emit(SOCKET_EVENTS.NEW_MESSAGE, messageData);
    io.to(senderId.toString()).emit(SOCKET_EVENTS.NEW_MESSAGE, messageData);
    console.log("Emitted newMessage to rooms:", receiverId, senderId);
    
    console.log("Saved last message in Redis for user:", receiverId);
    
    //  Check if receiver is actively viewing this chat
    const activeChat = await redisClient.get(`user:${receiverId}:activeChat`);
    const isReceiverViewingChat = activeChat === senderId.toString();
    
    console.log(` Checking active chat for receiver ${receiverId.toString()}:`);
    console.log(`   activeChat in Redis: ${activeChat}`);
    if (isReceiverViewingChat) {
      console.log(
        ` MATCH: User ${receiverId} is viewing chat with ${senderId} - NOT incrementing unread`
      );
    }
    
    
    const lastMessageTimestamp = new Date().toISOString();

    io.to(receiverId.toString()).emit(SOCKET_EVENTS.UPDATE_LAST_MESSAGE, {
      friendId: senderId.toString(),
      content: content || "",
      image: imageUrl || "",
      timestamp: lastMessageTimestamp,
      isCurrentlyViewing: isReceiverViewingChat,
    });

    // Sender also needs chat-list last message updates in real-time.
    io.to(senderId.toString()).emit(SOCKET_EVENTS.UPDATE_LAST_MESSAGE, {
      friendId: receiverId.toString(),
      content: content || "",
      image: imageUrl || "",
      timestamp: lastMessageTimestamp,
      isCurrentlyViewing: true,
    });

    if (!isReceiverViewingChat) {

      
      // HGET key field
      /* i store  unreadcountkey --> {
        senderid  unreadcountvalue
     } */
    // how to get ?
    // unreadcountkey senderid --> then we get that senderid send the messages
  

      const unreadCountKey = `user:${receiverId}:unreadCounts`;
      const currentUnreadCount = await redisClient.hGet(
        unreadCountKey,
        senderId.toString()
      );
      const newUnreadCount = currentUnreadCount
      ? parseInt(currentUnreadCount) + 1
      : 1;
      await redisClient.hSet(
        unreadCountKey,
        senderId.toString(),
        newUnreadCount.toString()
      );
      console.log(
        `📈 User ${receiverId} is NOT viewing - incremented unread count to ${newUnreadCount}`
      );
    } else {
      console.log(`⏭️ Skipped increment - receiver is viewing the chat`);
    }

    const serializedLastMessage = JSON.stringify({
      content: content || "",
      image: imageUrl || "",
      timestamp: lastMessageTimestamp,
    });

    await redisClient.hSet(
      `lastMessage:${receiverId.toString()}`,
      senderId.toString(),
      serializedLastMessage
    );

    // Persist for sender as well so chat list survives refresh for both users.
    await redisClient.hSet(
      `lastMessage:${senderId.toString()}`,
      receiverId.toString(),
      serializedLastMessage
    );


    console.log(
      `Updated last message for user ${receiverId} from ${senderId}`
    );

    return res.status(201).json({ success: true, message: newMessage });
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

    console.log("Message deleted:", deletedMessage);
    io.to(deletedMessage.receiver.toString()).emit(SOCKET_EVENTS.MESSAGE_DELETED, {
      messageId,
      sender: deletedMessage.sender,
      receiver: deletedMessage.receiver,
    });

    return res.status(200).json({
      success: true
    });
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
    // Delete all messages between the user and the friend
    // await messageModel.deleteMany({
    //   $or: [
    //     { sender: userId, receiver: friendId },
    //     { sender: friendId, receiver: userId },
    //   ],
    // });
    await messageModel.updateMany(
      { sender: userId, receiver: friendId },
      { $set: { deletedBySender: true } }
    );
    await messageModel.updateMany(
      { sender: friendId, receiver: userId },
      { $set: { deletedByReceiver: true } }
    );
      
    io.to(friendId.toString()).emit(SOCKET_EVENTS.UPDATE_LAST_MESSAGE, {
    friendId: userId.toString(), // Add the sender ID as friendId
    content: "No messages yet",
    image: "",
    timestamp: new Date().toISOString(),
    isCurrentlyViewing: true,
    });

    //this same apply to the sender as well
    io.to(userId.toString()).emit(SOCKET_EVENTS.UPDATE_LAST_MESSAGE, {
      friendId: friendId.toString(), // Add the sender ID as friendId
      content: "No messages yet",
      image: "",
      timestamp: new Date().toISOString(),
      isCurrentlyViewing: true,
    });

    const pipeline = redisClient.multi();


    pipeline.hDel(`lastMessage:${friendId.toString()}`, userId.toString());
    pipeline.hDel(`user:${friendId}:unreadCounts`, userId.toString());
    pipeline.hDel(`lastMessage:${userId.toString()}`, friendId.toString());    
    pipeline.hDel(`user:${userId}:unreadCounts`, friendId.toString());

    await pipeline.exec();
    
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

    const allCounts = await redisClient.hGetAll(unreadCountKey);

    const allLastMessages = {};
    const rawLastMessages = await redisClient.hGetAll(`lastMessage:${userId.toString()}`);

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
    const unreadCounts = {};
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
