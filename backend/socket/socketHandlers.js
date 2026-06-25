import userModel from "../models/userModel.js";

const onlineUsers = new Map(); // userId -> socket

export const registerSocketHandlers = (io) => {
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);


    socket.on("joinRoom", (userId) => {
      socket.userId = userId.toString();
      onlineUsers.set(socket.userId, socket);
      socket.join(socket.userId); // Join a room with the user's ID
      console.log(`User ${socket.userId} joined with socket ID: ${socket.id}`);
      // broadcast to everyone — user is online
      io.emit("statusChanged", { userId: socket.userId, isOnline: true, lastSeen: null });

      console.log(`User ${socket.userId} is online`);
    });

    socket.on("joinChatRoom", (roomId) => {
      socket.join(roomId);
      console.log(`User ${socket.userId} joined chat room: ${roomId}`);
    });

    socket.on("leaveChatRoom", (roomId) => {
      socket.leave(roomId);
      console.log(`User ${socket.userId} left chat room: ${roomId}`);
    });
    
    socket.on("disconnect", async () => {
      if (!socket.userId) return;

      onlineUsers.delete(socket.userId);
      socket.leave(socket.userId); // Leave the room with the user's ID
      const lastSeen = new Date();
      
      // save lastSeen to DB
      await userModel.findByIdAndUpdate(socket.userId, { lastSeen });

      // broadcast to everyone — user is offline + lastSeen
      io.emit("statusChanged", {
        userId: socket.userId,
        isOnline: false,
        lastSeen: lastSeen,
      });        
        

      console.log(`User ${socket.userId} is offline`);
    });

  });
};

export { onlineUsers };