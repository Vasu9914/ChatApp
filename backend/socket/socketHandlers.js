import userModel from "../models/userModel.js";

const onlineUsers = new Map(); // userId -> socket

export const registerSocketHandlers = (io) => {
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);


    socket.on("joinRoom", (userId) => {
      socket.userId = userId.toString();
      onlineUsers.set(socket.userId, socket);

      console.log(`User ${socket.userId} joined with socket ID: ${socket.id}`);
      // broadcast to everyone — user is online
      io.emit("statusChanged", { userId: socket.userId, isOnline: true, lastSeen: null });

      console.log(`User ${socket.userId} is online`);
    });
    
    socket.on("disconnect", async () => {
      if (!socket.userId) return;

      onlineUsers.delete(socket.userId);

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