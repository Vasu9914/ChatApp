import { redisClient } from "../config/redisClient.js";
import userModel from "../models/userModel.js";
import { SOCKET_EVENTS } from "../constants/socketEvents.js";
import getRoomId from "../services/getRoomId.js";

const USER_STATUS_TTL_SECONDS = 3600;

const setOnlineStatus = async (userId, isOnline) => {
  const statusPayload = JSON.stringify({
    isOnline,
    lastSeen: new Date().toISOString(),
  });

  await redisClient.set(`user:${userId}:online`, statusPayload);
  await redisClient.expire(`user:${userId}:online`, USER_STATUS_TTL_SECONDS);
};

const broadcastStatusToFriends = async (io, userId, isOnline) => {
  try {
    const user = await userModel.findById(userId);
    if (!user) return;

    const friendIds = user.friends || [];
    for (let friendId of friendIds) {
      const roomId = getRoomId(userId, friendId);
      io.to(roomId).emit(SOCKET_EVENTS.STATUS_CHANGED, {
        userId,
        isOnline,
        lastSeen: new Date(),
      });
    }
  } catch (error) {
    console.error("Error broadcasting user status:", error);
    io.emit(SOCKET_EVENTS.STATUS_CHANGED, {
      userId,
      isOnline,
      lastSeen: new Date(),
    });
  }
};

/**
 * Handles user joining a chat room (opening a chat)
 */
const handleJoinChatRoom = (socket) => async ({ myId, friendId }) => {
  const roomId = getRoomId(myId, friendId);
  socket.join(roomId);

  // Store active chat in Redis for efficient lookup
  await redisClient.set(`user:${myId}:activeChat`, friendId.toString());

  console.log(`User ${myId} joined chat room: ${roomId}`);
  console.log(`User ${myId} is now viewing chat with ${friendId}`);
};

/**
 * Handles user leaving a chat room (closing a chat)
 */
const handleLeaveChatRoom = (socket) => async ({ myId, friendId }) => {
  const roomId = getRoomId(myId, friendId);
  socket.leave(roomId);

  // Remove active chat from Redis
  await redisClient.del(`user:${myId}:activeChat`);

  console.log(`User ${myId} left chat room: ${roomId}`);
  console.log(`User ${myId} is no longer viewing chat`);
};

/**
 * Handles user coming online (joining the app)
 */
const handleJoinRoom = (socket, io) => async (userId) => {
  const normalizedUserId = userId.toString();

  socket.join(normalizedUserId);
  socket.userId = normalizedUserId;

  // Mark user as online
  await setOnlineStatus(normalizedUserId, true);
  await broadcastStatusToFriends(io, normalizedUserId, true);
  console.log(`User ${normalizedUserId} came online`);
};

/**
 * Handles user going offline (leaving the app)
 */
const handleLeaveRoom = (socket, io) => async (userId) => {
  const normalizedUserId = (userId || socket.userId || "").toString();
  if (!normalizedUserId) return;

  socket.leave(normalizedUserId);

  // Mark user as offline
  await setOnlineStatus(normalizedUserId, false);
  await broadcastStatusToFriends(io, normalizedUserId, false);
  console.log(`User ${normalizedUserId} went offline`);

  if (socket.userId === normalizedUserId) {
    socket.userId = null;
  }
};

/**
 * Handles socket disconnect
 */
const handleDisconnect = (socket, io) => async (reason) => {
  if (socket.userId) {
    // Mark user as offline when disconnected
    await setOnlineStatus(socket.userId, false);
    await broadcastStatusToFriends(io, socket.userId, false);
    console.log(`User ${socket.userId} disconnected and went offline`);

    socket.userId = null;
  }
  if (process.env.NODE_ENV !== "production") {
    console.log("Client disconnected:", socket.id, "Reason:", reason);
  }
};

/**
 * Register all socket event handlers
 */
export const registerSocketHandlers = (io) => {
  io.on("connection", (socket) => {
    console.log("New client connected:", socket.id);

    // Chat room handlers
    socket.on(SOCKET_EVENTS.JOIN_CHAT_ROOM, handleJoinChatRoom(socket));
    socket.on(SOCKET_EVENTS.LEAVE_CHAT_ROOM, handleLeaveChatRoom(socket));

    // Online status handlers
    socket.on(SOCKET_EVENTS.JOIN_ROOM, handleJoinRoom(socket, io));
    socket.on(SOCKET_EVENTS.LEAVE_ROOM, handleLeaveRoom(socket, io));

    // Disconnect handler
    socket.on("disconnect", handleDisconnect(socket, io));
  });
};
