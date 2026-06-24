import { createContext, useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { getUserData as getUserDataAPI } from "../api/userApi.js";
import socket from "../services/socket.js";
import { GlobalContext } from "./GlobalContext";
import { SOCKET_EVENTS } from "../utils/constants.js";

export const UserContext = createContext();

const UserContextProvider = ({ children }) => {
  const [userData, setUserData] = useState(null);
  const [isDataLoading, setIsDataLoading] = useState(true);

  const [friendData, setFriendData] = useState([]);
  const { token, setToken, navigate } = useContext(GlobalContext);

  const leaveRoomAndDisconnect = (userId) => {
    if (!userId) return;

    try {
      socket.emit(SOCKET_EVENTS.LEAVE_ROOM, userId);
      socket.disconnect();
    } catch (error) {
      console.error("Error disconnecting socket during logout:", error);
    }
  };

  const logout = () => {
    leaveRoomAndDisconnect(userData?._id);
    setUserData(null);
    setFriendData([]);
    setToken(null);
    setTimeout(() => {
      navigate("/login");
    }, 300);
  };

  // Fetch user data
  const getUserData = async () => {
    try {
      setIsDataLoading(true);
      const response = await getUserDataAPI();
      if (response.success) {
        console.log("User data fetched:", response);
        setUserData(response.user);
        const friends = response.user.friends || [];
        setFriendData(friends);      
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
    } finally {
      setIsDataLoading(false);
    }
  };


  // Get user data on token change
  useEffect(() => {
    if (token && !socket.connected) {
      socket.connect();
    }

    if (token) {
      getUserData(); 
    } 
  }, [token]);

  // Join socket room when user loaded
  useEffect(() => {
    if (userData) {
      socket.emit(SOCKET_EVENTS.JOIN_ROOM, userData._id);
      if(localStorage.getItem("userId") !== userData._id) {
        localStorage.setItem("userId", userData._id);      
      }
    }
  }, [userData]);

  useEffect(() => {
    socket.on(SOCKET_EVENTS.FORCE_LOGOUT, (data) => {
      const { message } = data || {};
      logout(message);
    });
    
    return () => {      
      socket.emit(SOCKET_EVENTS.LEAVE_ROOM, userData?._id);      
      socket.off(SOCKET_EVENTS.FORCE_LOGOUT);      
    };
  }, []);

  const value = {
    userData,
    setUserData,
    friendData,
    setFriendData,
    isDataLoading,
    isLoadingFriends: isDataLoading,
  };

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};

export default UserContextProvider;
