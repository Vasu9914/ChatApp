import { redisClient } from "../config/redisClient.js";
import userModel from "../models/userModel.js";
import { SOCKET_EVENTS } from "../constants/socketEvents.js";
import getRoomId from "../services/getRoomId.js";

const USER_STATUS_TTL_SECONDS = 3600;

const getUserSessionsKey = (userId) => `user:${userId}:sessions`;

const removeExpiredSessions = async (userId) => {
  const userSessionsKey = getUserSessionsKey(userId);
  const expiryCutoff = Date.now() - USER_STATUS_TTL_SECONDS * 1000;
  await redisClient.zRemRangeByScore(userSessionsKey, 0, expiryCutoff);
};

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
      const friend = await userModel.findById(friendId);

      if (friend && !(friend.blockedUsers || []).includes(userId)) {
        io.to(friendId.toString()).emit(SOCKET_EVENTS.STATUS_CHANGED, {
          userId,
          isOnline,
          lastSeen: new Date(),
        });
      }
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
const handleJoinChatRoom = (socket) => ({ myId, friendId }) => {
  const roomId = getRoomId(myId, friendId);
  socket.join(roomId);

  socket.activeChat = friendId.toString();
  socket.userId = myId.toString();

  console.log(`User ${myId} joined chat room: ${roomId}`);
  console.log(`User ${myId} is now viewing chat with ${friendId}`);
};

/**
 * Handles user leaving a chat room (closing a chat)
 */
const handleLeaveChatRoom = (socket) => ({ myId, friendId }) => {
  const roomId = getRoomId(myId, friendId);
  socket.leave(roomId);

  socket.activeChat = null;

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
  socket.activeChat = null;
  socket.sessionStartedAt = Date.now();

  await removeExpiredSessions(normalizedUserId);
  const userSessionsKey = getUserSessionsKey(normalizedUserId);
  const previousSessionCount = await redisClient.zCard(userSessionsKey);

  await redisClient.zAdd(userSessionsKey, {
    score: socket.sessionStartedAt,
    value: socket.id,
  });
  await redisClient.expire(userSessionsKey, USER_STATUS_TTL_SECONDS);

  if (previousSessionCount === 0) {
    await setOnlineStatus(normalizedUserId, true);
    await broadcastStatusToFriends(io, normalizedUserId, true);
    console.log(`User ${normalizedUserId} became online`);
  } else {
    console.log(
      `User ${normalizedUserId} opened another session (total: ${previousSessionCount + 1})`
    );
  }
};

/**
 * Handles user going offline (leaving the app)
 */
const handleLeaveRoom = (socket, io) => async (userId) => {
  const normalizedUserId = (userId || socket.userId || "").toString();
  if (!normalizedUserId) return;

  socket.leave(normalizedUserId);

  await removeExpiredSessions(normalizedUserId);
  const userSessionsKey = getUserSessionsKey(normalizedUserId);
  await redisClient.zRem(userSessionsKey, socket.id);
  const remainingSessions = await redisClient.zCard(userSessionsKey);

  if (remainingSessions === 0) {
    await setOnlineStatus(normalizedUserId, false);
    await broadcastStatusToFriends(io, normalizedUserId, false);
    console.log(`User ${normalizedUserId} left room and became offline`);
  } else {
    console.log(
      `User ${normalizedUserId} left one session (remaining: ${remainingSessions})`
    );
  }

  if (socket.userId === normalizedUserId) {
    socket.userId = null;
  }
};

/**
 * Handles socket disconnect
 */
const handleDisconnect = (socket, io) => async (reason) => {
  if (socket.userId) {
    await removeExpiredSessions(socket.userId);
    const userSessionsKey = getUserSessionsKey(socket.userId);
    await redisClient.zRem(userSessionsKey, socket.id);
    const remainingSessions = await redisClient.zCard(userSessionsKey);

    if (remainingSessions === 0) {
      await setOnlineStatus(socket.userId, false);
      await broadcastStatusToFriends(io, socket.userId, false);
      console.log(`User ${socket.userId} disconnected and became offline`);
    } else {
      console.log(
        `User ${socket.userId} disconnected one session (remaining: ${remainingSessions})`
      );
    }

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
