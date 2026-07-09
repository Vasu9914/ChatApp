export const registerSocketHandlers = (io) => {
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.join(socket.userId);
    console.log(`User ${socket.userId} joined with socket ID: ${socket.id}`);

    io.to(`watch:${socket.userId}`).emit("statusChanged", {
      userId: socket.userId,
      isOnline: true,
      lastSeen: null,
    });

    socket.on("joinChatRoom", (roomId, friendId) => {
      if (socket.currentWatch) {
        socket.leave(`watch:${socket.currentWatch}`);
      }
      socket.currentWatch = friendId.toString();
      socket.join(roomId);
      socket.join(`watch:${socket.currentWatch}`);
    });

    socket.on("leaveChatRoom", (roomId) => {
      socket.leave(roomId);
      if (socket.currentWatch) {
        socket.leave(`watch:${socket.currentWatch}`);
        console.log(`User ${socket.userId} left watch room: ${socket.currentWatch}`);
        socket.currentWatch = null;
      }
      console.log(`User ${socket.userId} left chat room: ${roomId}`);
    });

    socket.on("disconnect", async () => {
      const room_size = io.sockets.adapter.rooms.get(socket.userId)?.size || 0;
      if (room_size > 0) {
        console.log(`User ${socket.userId} still has ${room_size} active connections. Not marking as offline.`);
        return;
      }

      io.to(`watch:${socket.userId}`).emit("statusChanged", {
        userId: socket.userId,
        isOnline: false,
        lastSeen: new Date(),
      });

      console.log(`User ${socket.userId} is offline`);
    });
  });
};