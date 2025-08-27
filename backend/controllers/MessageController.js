import messageModel from "../models/messageModel.js";
import { redisClient } from "../config/redisClient.js";
import userModel from "../models/userModel.js";
import getRoomId from "../services/GetRoomId.js";
import { v2 as cloudinary } from "cloudinary";
const getMessages = async (req, res) => {
  const { friendId } = req.params;
  const userId = req.user._id;
  console.log(req.query);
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
  const { receiverId, content } = req.body;

  let imageUrl = null;

  // Handle image upload to Cloudinary if file is provided
  if (req.file) {
    try {
      const result = await cloudinary.uploader.upload(req.file.path, {
        resource_type: "image",
        folder: "messageImages",
      });
      imageUrl = result.secure_url;
      console.log("Image uploaded to Cloudinary:", imageUrl);
    } catch (uploadError) {
      console.error("Error uploading image to Cloudinary:", uploadError);
      return res.status(500).json({
        success: false,
        message: "Failed to upload image",
      });
    }
  }

  const senderId = req.user._id;

  console.log("senderId:", senderId, "NAME:", req.user.name);
  if (!receiverId || (!content && !imageUrl)) {
    return res.status(400).json({
      success: false,
      message: "Receiver ID and content or image are required",
    });
  }

  try {
    const newMessage = await messageModel.create({
      sender: senderId,
      receiver: receiverId,
      content,
      image: imageUrl,
    });

    // Emit to both sender and receiver immediately for real-time updates
    const messageData = {
      ...newMessage.toObject(),
      timestamp: new Date(),
    };

    // Emit to receiver
    io.to(receiverId.toString()).emit("newMessage", messageData);
    // Emit to sender for immediate UI update
    // io.to(senderId.toString()).emit("newMessage", messageData);

    // Set last message in Redis (non-blocking)
    redisClient.set(
      `user:${receiverId}:lastMessageFrom:${senderId}`,
      JSON.stringify(content ? { content } : { image: imageUrl })
    ).catch(err => console.error("Redis set error:", err));

    // Update unread count (non-blocking)
    const countKey = `user:${receiverId}:unreadCountFrom:${senderId}`;
    redisClient.get(countKey).then(currentCount => {
      if (currentCount === null) {
        redisClient.set(countKey, 1);
      } else {
        redisClient.incr(countKey);
      }
    }).catch(err => console.error("Redis count error:", err));

    res.status(201).json({ success: true, message: newMessage });
  } catch (error) {
    console.error("Error sending message:", error);
    res.status(500).json({ success: false, message: "Failed to send message" });
  }
};
const markMessagesAsRead = async (req, res) => {
  try {
    const io = req.app.get("io");
    const { friendId } = req.body;
    const userId = req.user._id;

    // Mark messages as read
    await messageModel.updateMany(
      { sender: friendId, receiver: userId, isRead: false },
      { $set: { isRead: true } }
    );
    //also chnage lastseen of that friend
    await userModel.findByIdAndUpdate(userId, {
      lastSeen: new Date(),
    });

    //count unread
    const unreadCount = await redisClient.get(
      `user:${userId}:unreadCountFrom:${friendId}`
    );
    console.log(`Unread count from ${friendId} to ${userId}: ${unreadCount}`);

    const countKey = `user:${userId}:unreadCountFrom:${friendId}`;
    await redisClient.set(countKey, 0);
    // Get friend's socket ID from Redis
    const friendSocketId = await redisClient.get(`user:${friendId}`);
    console.log(`Friend's socket ID for ${friendId}: ${friendSocketId}`);
    if (friendSocketId) {
      // Send real-time event to friend
      io.to(friendId).emit("messagesRead", { friendId, userId });
    } else {
      console.log(`Friend ${friendId} is offline, skipping emit.`);
    }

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
    const { messageId } = req.body;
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
      success: true,
      message: "Message deleted successfully",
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
  const { messageId, content } = req.body;
  try {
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
      message: "Message updated successfully",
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
  const { friendId } = req.body;
  const userId = req.user._id;

  try {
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

    await redisClient.del(`user:${userId}:lastMessageFrom:${friendId}`);
    await redisClient.del(`user:${userId}:unreadCountFrom:${friendId}`);
    res.status(200).json({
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
    const { userId, friendId } = req.body;
    const lastMessage = await redisClient.get(
      `user:${userId}:lastMessageFrom:${friendId}`
    );
    console.log("Last message from Redis:", lastMessage);
    const unreadCount = await redisClient.get(
      `user:${userId}:unreadCountFrom:${friendId}`
    );
    console.log(`Unread count from ${friendId} to ${userId}: ${unreadCount}`);

    return res.json({
      success: true,
      lastMessage: lastMessage ? JSON.parse(lastMessage) : null,
      unreadCount: parseInt(unreadCount) || 0,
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
