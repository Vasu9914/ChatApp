  import { io } from "socket.io-client";
  import { SOCKET_EVENTS } from "../utils/constants.js";

  const backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";
  const socket = io(backendUrl, {
    transports: ["websocket", "polling"],
    upgrade: true,
    rememberUpgrade: true,
    timeout: 10000,
    forceNew: false,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionAttempts: 5,
    autoConnect: false, 
    auth: (cb) => {
      cb({ token: localStorage.getItem("token") }); // re-reads token every time
    },
  });

  socket.on(SOCKET_EVENTS.CONNECT, () => {
    console.log("Connected:", socket.id);
  });

  socket.on(SOCKET_EVENTS.DISCONNECT, (reason) => {
    console.log("Socket disconnected:", reason);
  });

  socket.on("connect_error", (error) => {  
    console.error("Socket connection error:", error.message);  
  });

  socket.on("reconnect", (attemptNumber) => {
    console.log("Socket reconnected after", attemptNumber, "attempts");
  });

  socket.on("reconnect_attempt", (attemptNumber) => {
    console.log("Socket attempting to reconnect, attempt number:", attemptNumber);
  });

  socket.on("reconnect_failed", (error) => {    
  console.error("Socket reconnection failed:", error);
  });

  export default socket;