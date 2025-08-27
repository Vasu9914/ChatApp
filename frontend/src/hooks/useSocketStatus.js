import { useEffect, useContext } from "react";
import { io } from "socket.io-client";
import { UserContext } from "../contexts/UserContext";

const backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:10000";

function useSocketStatus() {
  const { userData } = useContext(UserContext);

  useEffect(() => {
    if (!userData) return;

    const socket = io(backendUrl, {
      autoConnect: true,
      transports: ["websocket"],
    });

    socket.on("connect", () => {
      console.log("Socket connected:", socket.id);
      // Join the user's room and let socket manager handle online status
      socket.emit("joinRoom", userData._id);
    });

    socket.on("disconnect", () => {
      console.log("Socket disconnected:", socket.id);
      // Socket manager will automatically handle offline status
    });

    return () => {
      socket.disconnect();
    };
  }, [userData]);
}

export default useSocketStatus;
