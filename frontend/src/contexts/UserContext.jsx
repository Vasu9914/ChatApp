import { createContext, useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { getUserData as getUserDataAPI } from "../api/authApi";
import socket from "../services/socket.js";
import { GlobalContext } from "./GlobalContext";

export const UserContext = createContext();

const UserContextProvider = ({ children }) => {
  const [userData, setUserData] = useState(null);
  const [isDataLoading, setIsDataLoading] = useState(true);

  const [friendData, setFriendData] = useState([]);

  const { token, setToken, navigate } = useContext(GlobalContext);

  // Fetch user data
  const getUserData = async () => {
    try {
      setIsDataLoading(true);
      const response = await getUserDataAPI();
      if (response.success) {
        setUserData(response.user);
        setFriendData(response.user.friends);
      } else {
        toast.error(response.message || "Failed to fetch user data");
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
    } finally {
      setIsDataLoading(false);
    }
  };

  
  // Get user data on token change
  useEffect(() => {
    if (token) {
      getUserData();
    } else {
      setUserData(null);
    }
  }, [token]);

  // Join socket room when user loaded
  useEffect(() => {
    if (userData) {
      socket.emit("joinRoom", userData._id);
    }
  }, [userData]);

  useEffect(() => {
    socket.on("friendDeleted", (data) => {
      const { friendId } = data;

      setFriendData((prevFriends) =>
        prevFriends.filter((friend) => friend._id !== friendId)
      );
      toast.success("Friend removed successfully");
    });

    socket.on("friendAdded", (data) => {
      const { friend } = data;

      setFriendData((prevFriends) => {
        // Check if friend already exists to avoid duplicates
        const existingFriend = prevFriends.find((f) => f._id === friend._id);
        if (!existingFriend) {
          return [...prevFriends, friend];
        }
        return prevFriends;
      });
      // Removed toast to reduce UI blocking
    });

    socket.on("passwordReset", (data) => {
      console.log("passwordReset event received:", data);
      const { message } = data;
      setUserData(null);
      setToken(null);
      navigate("/login");
      toast.success(message);
    });

    return () => {
      socket.off("friendDeleted");
      socket.off("friendAdded");
      socket.emit("leaveUserRoom", userData?._id);
      socket.off("passwordReset");
    };
  }, []);

  const value = {
    userData,
    setUserData,
    friendData,
    setFriendData,
    isDataLoading,
  };

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};

export default UserContextProvider;
