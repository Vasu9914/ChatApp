import { io } from "socket.io-client";

const backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:10000";
const socket = io(backendUrl, {
  autoConnect: true,
  transports: ["websocket"],
  upgrade: true,
  rememberUpgrade: true,
  timeout: 5000,
  forceNew: false,
  reconnection: true,
  reconnectionDelay: 1000,
  reconnectionAttempts: 5,
  maxReconnectionAttempts: 5,
});

socket.on("connect", () => {
  // Connection established
});

socket.on("disconnect", () => {
  // Connection lost
});

socket.on("connect_error", (error) => {
  console.error("Socket connection error:", error);
});

export default socket;
