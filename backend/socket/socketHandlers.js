import { redisClient } from "../config/redisClient.js";
import userModel from "../models/userModel.js";
import { SOCKET_EVENTS } from "../constants/socketEvents.js";
import getRoomId from "../services/getRoomId.js";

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
  socket.join(userId);
  socket.userId = userId.toString();
  socket.activeChat = null;

  const onlineStatus = JSON.stringify({
    isOnline: true,
    lastSeen: new Date().toISOString(),
  });

  await redisClient.set(`user:${userId}:online`, onlineStatus);
  await redisClient.expire(`user:${userId}:online`, 3600);

  try {
    const user = await userModel.findById(userId);
    if (user) {
      const friendIds = user.friends || [];

      for (let friendId of friendIds) {
        const friend = await userModel.findById(friendId);

        if (friend && !(friend.blockedUsers || []).includes(userId)) {
          io.to(friendId.toString()).emit(SOCKET_EVENTS.STATUS_CHANGED, {
            userId: userId,
            isOnline: true,
            lastSeen: new Date(),
          });
        }
      }
    }
  } catch (error) {
    console.error("Error broadcasting online status:", error);
    socket.broadcast.emit(SOCKET_EVENTS.STATUS_CHANGED, {
      userId: userId,
      isOnline: true,
      lastSeen: new Date(),
    });
  }

  console.log(`User ${userId} joined room and marked online in Redis`);
};

/**
 * Handles user going offline (leaving the app)
 */
const handleLeaveRoom = (socket) => async (userId) => {
  socket.leave(userId);

  const offlineStatus = JSON.stringify({
    isOnline: false,
    lastSeen: new Date().toISOString(),
  });

  await redisClient.set(`user:${userId}:online`, offlineStatus);

  console.log(`User ${userId} left room and marked offline in Redis`);
};

/**
 * Handles socket disconnect
 */
const handleDisconnect = (socket, io) => async (reason) => {
  if (socket.userId) {
    const offlineStatus = JSON.stringify({
      isOnline: false,
      lastSeen: new Date().toISOString(),
    });

    await redisClient.set(`user:${socket.userId}:online`, offlineStatus);

    console.log(
      `User ${socket.userId} disconnected and marked offline in Redis`
    );

    try {
      const user = await userModel.findById(socket.userId);
      if (user) {
        const friendIds = user.friends || [];

        for (let friendId of friendIds) {
          const friend = await userModel.findById(friendId);

          if (
            friend &&
            !(friend.blockedUsers || []).includes(socket.userId)
          ) {
            io.to(friendId.toString()).emit(SOCKET_EVENTS.STATUS_CHANGED, {
              userId: socket.userId,
              isOnline: false,
              lastSeen: new Date(),
            });
          }
        }
      }
    } catch (error) {
      console.error("Error broadcasting offline status:", error);
      // Fallback to broadcast if error
      socket.broadcast.emit(SOCKET_EVENTS.STATUS_CHANGED, {
        userId: socket.userId,
        isOnline: false,
        lastSeen: new Date(),
      });
    }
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
    socket.on(SOCKET_EVENTS.LEAVE_ROOM, handleLeaveRoom(socket));

    // Disconnect handler
    socket.on("disconnect", handleDisconnect(socket, io));
  });
};
