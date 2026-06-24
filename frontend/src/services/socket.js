import { io } from "socket.io-client";
import { SOCKET_EVENTS } from "../utils/constants.js";

const backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";
const socket = io(backendUrl, {
  autoConnect: true,
  transports: ["websocket", "polling"],
  upgrade: true,
  rememberUpgrade: true,
  timeout: 10000,
  forceNew: false,
  reconnection: true,
  reconnectionDelay: 1000,
  reconnectionAttempts: 5,
  maxReconnectionAttempts: 5,
});

socket.on(SOCKET_EVENTS.CONNECT, () => {
  const userId = localStorage.getItem("userId");
  if(userId) {
    socket.emit("joinRoom", userId);
  }  
});

socket.on(SOCKET_EVENTS.DISCONNECT, (reason) => {
  console.log(" Socket disconnected:", reason);
});

socket.on("connect_error", (error) => {
  console.error(" Socket connection error:", error.message);
  console.error("Error details:", error);
});

socket.on("reconnect", (attemptNumber) => {
  console.log(" Socket reconnected after", attemptNumber, "attempts");
});

socket.on("reconnect_error", (error) => {
  console.error(" Socket reconnection failed:", error);
});

export default socket;
