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

app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  if (res.headersSent) {
    return next(err);
  }

  return res.status(500).json({
    success: false,
    message: err.message || "Internal server error",
  });
});

io.on("connection", (socket) => {
  console.log("New client connected:", socket.id);

  // Handle user joining a room
  socket.on("joinChatRoom", ({ myId, friendId }) => {
    const roomId = getRoomId(myId, friendId);
    socket.join(roomId);
    
    socket.activeChat = friendId.toString();
    socket.userId = myId.toString();
    
    console.log(`User ${myId} joined chat room: ${roomId}`);
    console.log(`User ${myId} is now viewing chat with ${friendId}`);
  });

  socket.on("LeaveChatRoom", ({ myId, friendId }) => {
    const roomId = getRoomId(myId, friendId);
    socket.leave(roomId);
    
    socket.activeChat = null;
    
    console.log(`User ${myId} left chat room: ${roomId}`);
    console.log(`User ${myId} is no longer viewing chat`);
  });

  socket.on("joinRoom", async (userId) => {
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
      socket.broadcast.emit("statusChanged", {
        userId: userId,
        isOnline: true,
        lastSeen: new Date(),
      });
    }

    console.log(`User ${userId} joined room and marked online in Redis`);
  });

  socket.on("leaveUserRoom", async (userId) => {
    socket.leave(userId);


    const offlineStatus = JSON.stringify({
      isOnline: false,
      lastSeen: new Date().toISOString(),
    });

    await redisClient.set(`user:${userId}:online`, offlineStatus);

    console.log(`User ${userId} left room and marked offline in Redis`);
  });


  socket.on("disconnect", async (reason) => {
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
    if (process.env.NODE_ENV !== 'production') {
      console.log("Client disconnected:", socket.id, "Reason:", reason);
    }
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
