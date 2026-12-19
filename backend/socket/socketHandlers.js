import mongoose from "mongoose";
import userModel from "../models/userModel.js";

/**
 * Deterministically derive a room ID for a 1:1 chat between two users.
 * Never trust a client-supplied roomId for authorization — derive it
 * server-side so a client can't join an arbitrary conversation.
 */
function getRoomId(userIdA, userIdB) {
  return [userIdA.toString(), userIdB.toString()].sort().join("_");
}

async function canAccessChat(userId, friendId) {
  if (
    !mongoose.Types.ObjectId.isValid(userId) ||
    !mongoose.Types.ObjectId.isValid(friendId)
  ) {
    return false;
  }

  const [user, friend] = await Promise.all([
    userModel.findById(userId).select("friends blockedUsers"),
    userModel.findById(friendId).select("blockedUsers"),
  ]);

  if (!user || !friend) return false;

  const isFriend = user.friends.some(
    (id) => id.toString() === friendId.toString()
  );
  if (!isFriend) return false;

  // Check blocking in BOTH directions
  const userBlockedFriend = user.blockedUsers.some(
    (id) => id.toString() === friendId.toString()
  );
  const friendBlockedUser = friend.blockedUsers.some(
    (id) => id.toString() === userId.toString()
  );
  if (userBlockedFriend || friendBlockedUser) return false;

  return true;
}

export const registerSocketHandlers = (io) => {
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.join(socket.userId);
    console.log(`User ${socket.userId} joined with socket ID: ${socket.id}`);

    // Track which friend's presence this socket is currently watching,
    // so we can clean it up reliably on leave/disconnect.
    socket.currentWatch = null;

    io.to(`watch:${socket.userId}`).emit("statusChanged", {
      userId: socket.userId,
      isOnline: true,
      lastSeen: null,
    });

    socket.on("joinChatRoom", async (friendId) => {
      const allowed = await canAccessChat(socket.userId, friendId);

      if (!allowed) {
        return socket.emit("error", { message: "Unauthorized" });
      }

      // Derive roomId server-side — never trust a client-supplied roomId,
      // since it would let a validated friendId be paired with an
      // unrelated conversation's room.
      const roomId = getRoomId(socket.userId, friendId);

      // If this socket was already watching someone else, clean that up first.
      if (socket.currentWatch && socket.currentWatch !== friendId) {
        socket.leave(`watch:${socket.currentWatch}`);
      }

      socket.join(roomId);
      socket.join(`watch:${friendId}`);
      socket.currentWatch = friendId;

      socket.emit("joinedChatRoom", { roomId, friendId });

      console.log(
        `User ${socket.userId} joined room ${roomId} and is watching ${friendId}`
      );
    });

    socket.on("leaveChatRoom", (friendId) => {
      if (!friendId) return;

      const roomId = getRoomId(socket.userId, friendId);
      socket.leave(roomId);

      if (socket.currentWatch === friendId) {
        socket.leave(`watch:${socket.currentWatch}`);
        console.log(
          `User ${socket.userId} left watch room: ${socket.currentWatch}`
        );
        socket.currentWatch = null;
      }

      console.log(`User ${socket.userId} left chat room: ${roomId}`);
    });

    socket.on("disconnect", async () => {
      // Clean up the watch subscription for whichever friend this socket
      // was watching, same as an explicit leaveChatRoom.
      if (socket.currentWatch) {
        socket.leave(`watch:${socket.currentWatch}`);
        socket.currentWatch = null;
      }

      const room_size = io.sockets.adapter.rooms.get(socket.userId)?.size || 0;
      if (room_size > 0) {
        console.log(
          `User ${socket.userId} still has ${room_size} active connections. Not marking as offline.`
        );
        return;
      }

      await userModel.findByIdAndUpdate(socket.userId, {
        $set: { lastSeen: new Date() },
      });
      io.to(`watch:${socket.userId}`).emit("statusChanged", {
        userId: socket.userId,
        isOnline: false,
        lastSeen: new Date(),
      });
      
      console.log(`User ${socket.userId} is offline`);
    });
  });
};