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

app.set("io", io); // this is set so that we accress serversocket instance in controllers using req.app.get("io")
// app.use("/api/user", userRouter);
app.use("/api/messages", messageRouter);
app.use("/api/otp", otpRouter);
// app.use("/api/auth", AuthRouter);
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
