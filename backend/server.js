import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import dotenv from "dotenv";
import connectDB from "./config/connectDb.js";
import userRouter from "./routes/userRoute.js";
import messageRouter from "./routes/messageRoute.js";
import { redisClient } from "./config/redisClient.js";
import connectCloudinary from "./config/cloudinary.js";
import otpRouter from "./routes/otpRoute.js";
import getRoomId from "./services/getRoomId.js";
import connectRedis from "./config/redisClient.js";
dotenv.config();
connectDB();
connectCloudinary();
const app = express();
const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: ["http://localhost:5173", "http://localhost:3000", "http://localhost:4173"],
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  },
});

app.use(cors({
  origin: ["http://localhost:5173", "http://localhost:3000", "http://localhost:4173"],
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
    console.log(`User ${myId} joined chat room: ${roomId}`);
  });

  socket.on("LeaveChatRoom", ({ myId, friendId }) => {
    const roomId = getRoomId(myId, friendId);
    socket.leave(roomId);
    console.log(`User ${myId} left chat room: ${roomId}`);
  });

  socket.on("joinRoom", async (userId) => {
    socket.join(userId);
    socket.userId = userId; // store userId in socket object for later use

    // Stringify the object before storing in Redis
    const onlineStatus = JSON.stringify({
      isOnline: true,
      lastSeen: new Date().toISOString(),
    });

    await redisClient.set(`user:${userId}:online`, onlineStatus);
    await redisClient.expire(`user:${userId}:online`, 3600); // expires after 1 hour

    // broadcast online status to all clients
    socket.broadcast.emit("statusChanged", {
      userId: userId,
      isOnline: true,
      lastSeen: new Date(),
    });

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

      socket.broadcast.emit("statusChanged", {
        userId: socket.userId,
        isOnline: false,
        lastSeen: new Date(),
      });
    }
    console.log("Client disconnected:", socket.id, "Reason:", reason);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
