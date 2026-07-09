import dotenv from "dotenv";
dotenv.config();

import cors from "cors";
import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import connectCloudinary from "./config/cloudinary.js";
import connectDB from "./config/connectDb.js";
import { setIO } from "./config/socket.js";
import authRoutes from "./routes/authRoute.js";
import blockRoutes from "./routes/blockRoutes.js";
import friendRoutes from "./routes/friendRoute.js";
import statusRoutes from "./routes/statusRoutes.js";
import userRoutes from "./routes/userRoute.js";
import messageRouter from "./routes/messageRoute.js";
import otpRouter from "./routes/otpRoute.js";
import { registerSocketHandlers } from "./socket/socketHandlers.js";
import { socketAuthMiddleware } from "./middleware/socketAuthMiddleware.js";

connectDB();
connectCloudinary();

const app = express();
const server = createServer(app);

// CHANGED: no credentials needed with "*", so drop credentials: true here
// (keeps "*" working without the browser rejecting it)
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE"],
  },
});

// Set IO instance for use in controllers
setIO(io);

// CHANGED: same fix here — drop credentials: true while using "*"
app.use(cors({
  origin: "*",
  methods: ["GET", "POST", "PUT", "DELETE"],
}));

app.use(express.json());


io.use(socketAuthMiddleware);

app.set("io", io); // used to access socket instance in controllers via req.app.get("io")

app.use("/api/messages", messageRouter);
app.use("/api/otp", otpRouter);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/friends", friendRoutes);
app.use("/api/block", blockRoutes);
app.use("/api/status", statusRoutes);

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

registerSocketHandlers(io);

const PORT = process.env.PORT || 5000;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});