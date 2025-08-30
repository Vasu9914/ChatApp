import axios from "axios";
import { createContext, useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
// import { useFriends } from "../hooks/useFriends.js";
import socket from "../services/socket.js";
import { GlobalContext } from "./GlobalContext";

export const UserContext = createContext();

const UserContextProvider = ({ children }) => {
  const [userData, setUserData] = useState(null);
  const [isDataLoading, setIsDataLoading] = useState(true);

  const [friendData, setFriendData] = useState([]);

  const { backendUrl, token, navigate, setToken } = useContext(GlobalContext);

  // Fetch user data
  const getUserData = async () => {
    try {
      setIsDataLoading(true);
      const response = await axios(`${backendUrl}/api/user/getUserData`, {
        headers: { token },
      });
      console.log("User data fetched:", response.data);
      if (response.data.success) {
        setUserData(response.data.user);
        setFriendData(response.data.user.friends);
      } else {
        toast.error(response.data.message || "Failed to fetch user data");
      }
    } catch (error) {
    } finally {
      setIsDataLoading(false);
    }
  };


  // Get user data on token change
  useEffect(() => {
      
      getUserData();

  }, [token, backendUrl]);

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
      const { message, userId, email } = data;
      setUserData(null);

      setToken(null);
      toast.success(message);
    });

    return () => {
      socket.off("friendDeleted");
      socket.off("friendAdded");
      socket.emit("leaveUserRoom", userData?._id);
      socket.off("passwordReset");
    };
  }, []);


  useEffect(() => {
    if (!token) {
      setUserData(null);
    }
  }, [token]);


  const value = {
    userData,
    setUserData,
    friendData,
    setFriendData,
    isDataLoading
  };

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};

export default UserContextProvider;
