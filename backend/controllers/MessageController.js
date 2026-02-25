import messageModel from "../models/messageModel.js";
import { redisClient } from "../config/redisClient.js";
import userModel from "../models/userModel.js";
import getRoomId from "../services/getRoomId.js";
import { v2 as cloudinary } from "cloudinary";
import mongoose from "mongoose";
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

  // Parse integers and clamp values
  let page = parseInt(req.query.page) || 1;
  let limit = parseInt(req.query.limit) || 20;
  page = Math.max(page, 1);

  try {
    const messages = await messageModel
      .find({
        $or: [
          { sender: userId, receiver: friendId },
          { sender: friendId, receiver: userId },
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

    const messageData = {
      ...newMessage.toObject(),
      timestamp: new Date(),
    };

    // Emit to receiver and sender
    io.to(receiverId.toString()).emit("newMessage", messageData);
    io.to(senderId.toString()).emit("newMessage", messageData);
    console.log("Emitted newMessage to rooms:", receiverId, senderId);



    io.to(receiverId.toString()).emit("updatelastmessage", {
      friendId: senderId.toString(), // Add the sender ID as friendId
      content: content || "",
      image: imageUrl || "",
      timestamp: new Date().toISOString(),
    });


    console.log("Saved last message in Redis for user:", receiverId);
    // Increment unread count in Redis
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

    const lastMessageKey = `user:${receiverId}:lastMessageFrom:${senderId}`;
    await redisClient.hSet(lastMessageKey, {
      content: content || "",
      image: imageUrl || "",
      timestamp: new Date().toISOString(),
    });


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

    // Mark messages as read
    await messageModel.updateMany(
      { sender: friendId, receiver: userId, isRead: false },
      { $set: { isRead: true } }
    );

    io.to(friendId).emit("messagesRead", { friendId, userId });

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
    const deletedMessage = await messageModel.findByIdAndDelete(messageId);
    if (!deletedMessage) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }
    console.log("Message deleted:", deletedMessage);
    io.to(deletedMessage.receiver.toString()).emit("messageDeleted", {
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
    
    const updatedMessage = await messageModel.findByIdAndUpdate(
      messageId,
      { content },
      { new: true }
    );
    if (!updatedMessage) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }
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
    
    console.log("Clearing chat between user:", userId, "and friend:", friendId);
    const io = req.app.get("io");
    // Delete all messages between the user and the friend
    await messageModel.deleteMany({
      $or: [
        { sender: userId, receiver: friendId },
        { sender: friendId, receiver: userId },
      ],
    });
    const roomId = getRoomId(userId, friendId);
    // Notify both users in the chat room
    console.log("Room Id", roomId);

    io.to(roomId.toString()).emit("chatCleared", { userId, friendId });
      
    io.to(friendId.toString()).emit("updatelastmessage", {
    friendId: userId.toString(), // Add the sender ID as friendId
    content: "No messages yet",
    image: "",
    timestamp: new Date().toISOString(),
    isCurrentlyViewing: true,
    });

    //this same apply to the sender as well
    io.to(userId.toString()).emit("updatelastmessage", {
      friendId: friendId.toString(), // Add the sender ID as friendId
      content: "No messages yet",
      image: "",
      timestamp: new Date().toISOString(),
      isCurrentlyViewing: true,
    });

// i want to chnaged the last message to empty in redis as well when chat is cleared
    const lastMessageKeyFriend = `user:${friendId}:lastMessageFrom:${userId}`;
    await redisClient.del(lastMessageKeyFriend);
    await redisClient.hDel(`user:${friendId}:unreadCounts`, userId.toString());
    const lastMessageKey = `user:${userId}:lastMessageFrom:${friendId}`;
    await redisClient.del(lastMessageKey);

    
    await redisClient.hDel(`user:${userId}:unreadCounts`, friendId.toString());


    console.log("Chat cleared and users notified in room:", roomId);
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

    console.log("Fetching all unread counts from Redis");
    const unreadCountKey = `user:${userId}:unreadCounts`;

    // Get the hash object with all counts
    const allCounts = await redisClient.hGetAll(unreadCountKey);

    const allLastMessages = {};
    for (const friendId of Object.keys(allCounts)) {
      const lastMessageKey = `user:${userId}:lastMessageFrom:${friendId}`;
      const lastMessage = await redisClient.hGetAll(lastMessageKey);
      if (lastMessage && Object.keys(lastMessage).length > 0) {
        allLastMessages[friendId] = lastMessage;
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
