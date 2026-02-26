import dotenv from "dotenv";
dotenv.config();  // Must be FIRST!

import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import connectDB from "./config/connectDb.js";
import userRouter from "./routes/userRoute.js";
import messageRouter from "./routes/messageRoute.js";
import { redisClient } from "./config/redisClient.js";
import connectCloudinary from "./config/cloudinary.js";
import otpRouter from "./routes/otpRoute.js";
import getRoomId from "./services/getRoomId.js";
import connectRedis from "./config/redisClient.js";
import { setIO } from "./config/socket.js";
import userModel from "./models/userModel.js";
connectDB();
connectCloudinary();
const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  },
});

// Set IO instance for use in controllers
setIO(io);

app.use(cors({
  origin: "*",
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE"],
}));
app.use(express.json());

app.set("io", io);
app.use("/api/user", userRouter);
app.use("/api/messages", messageRouter);
app.use("/api/otp", otpRouter);
app.get("/", (req, res) => {
  res.json({ message: "Chat App Backend API" });
});

io.on("connection", (socket) => {
  console.log("New client connected:", socket.id);

  // Handle user joining a room
  socket.on("joinChatRoom", ({ myId, friendId }) => {
    const roomId = getRoomId(myId, friendId);
    socket.join(roomId);
    
    // ⭐ TRACK ACTIVE CHAT: Store which friend the user is currently viewing
    socket.activeChat = friendId.toString();
    socket.userId = myId.toString();
    
    console.log(`User ${myId} joined chat room: ${roomId}`);
    console.log(`⭐ User ${myId} is now viewing chat with ${friendId}`);
  });

  socket.on("LeaveChatRoom", ({ myId, friendId }) => {
    const roomId = getRoomId(myId, friendId);
    socket.leave(roomId);
    
    // ⭐ CLEAR ACTIVE CHAT: User is no longer viewing this chat
    socket.activeChat = null;
    
    console.log(`User ${myId} left chat room: ${roomId}`);
    console.log(`User ${myId} is no longer viewing chat`);
  });

  socket.on("joinRoom", async (userId) => {
    socket.join(userId);
    socket.userId = userId.toString(); // Ensure string format for consistency
    socket.activeChat = null; // Initialize activeChat

    // Stringify the object before storing in Redis
    const onlineStatus = JSON.stringify({
      isOnline: true,
      lastSeen: new Date().toISOString(),
    });

    await redisClient.set(`user:${userId}:online`, onlineStatus);
    await redisClient.expire(`user:${userId}:online`, 3600); // expires after 1 hour

    // Emit online status only to users who haven't blocked this user
    try {
      const user = await userModel.findById(userId);
      if (user) {
        const friendIds = user.friends || [];
        // Send status to all friends except those who blocked this user
        for (let friendId of friendIds) {
          const friend = await userModel.findById(friendId);
          // Only send if friend hasn't blocked this user
          if (friend && !(friend.blockedUsers || []).includes(userId)) {
            io.to(friendId.toString()).emit("statusChanged", {
              userId: userId,
              isOnline: true,
              lastSeen: new Date(),
            });
          }
        }
      }
    } catch (error) {
      console.error("Error broadcasting online status:", error);
      // Fallback to broadcast if error
      socket.broadcast.emit("statusChanged", {
        userId: userId,
        isOnline: true,
        lastSeen: new Date(),
      });
    }

    console.log(`User ${userId} joined room and marked online in Redis`);
  });

  // Handle user leaving a room manually
  socket.on("leaveUserRoom", async (userId) => {
    socket.leave(userId);

    // Update status to offline instead of deleting
    const offlineStatus = JSON.stringify({
      isOnline: false,
      lastSeen: new Date().toISOString(),
    });

    await redisClient.set(`user:${userId}:online`, offlineStatus);

    console.log(`User ${userId} left room and marked offline in Redis`);
  });

  // Handle disconnect
  socket.on("disconnect", async (reason) => {
    if (socket.userId) {
      // Stringify the object before storing in Redis
      const offlineStatus = JSON.stringify({
        isOnline: false,
        lastSeen: new Date().toISOString(),
      });

      await redisClient.set(`user:${socket.userId}:online`, offlineStatus);

      console.log(
        `User ${socket.userId} disconnected and marked offline in Redis`
      );

      // Emit offline status only to users who haven't blocked this user
      try {
        const user = await userModel.findById(socket.userId);
        if (user) {
          const friendIds = user.friends || [];
          // Send status to all friends except those who blocked this user
          for (let friendId of friendIds) {
            const friend = await userModel.findById(friendId);
            // Only send if friend hasn't blocked this user
            if (friend && !(friend.blockedUsers || []).includes(socket.userId)) {
              io.to(friendId.toString()).emit("statusChanged", {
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
        socket.broadcast.emit("statusChanged", {
          userId: socket.userId,
          isOnline: false,
          lastSeen: new Date(),
        });
      }
    }
    // Only log disconnects in development to reduce noise
    if (process.env.NODE_ENV !== 'production') {
      console.log("Client disconnected:", socket.id, "Reason:", reason);
    }
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
