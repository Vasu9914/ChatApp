import { io } from "socket.io-client";

const backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";
const socket = io(backendUrl, {
  autoConnect: true,
  transports: ["websocket", "polling"], // Allow both websocket and polling as fallback
  upgrade: true,
  rememberUpgrade: true,
  timeout: 10000, // Increased timeout
  forceNew: false,
  reconnection: true,
  reconnectionDelay: 1000,
  reconnectionAttempts: 5,
  maxReconnectionAttempts: 5,
});

socket.on("connect", () => {
  console.log("✅ Socket connected successfully:", socket.id);
});

socket.on("disconnect", (reason) => {
  console.log("❌ Socket disconnected:", reason);
});

socket.on("connect_error", (error) => {
  console.error("🚫 Socket connection error:", error.message);
  console.error("Error details:", error);
});

socket.on("reconnect", (attemptNumber) => {
  console.log("🔄 Socket reconnected after", attemptNumber, "attempts");
});

socket.on("reconnect_error", (error) => {
  console.error("🔄❌ Socket reconnection failed:", error);
});

export default socket;
