import axios from "axios";
import { createContext, useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { useFriends } from "../hooks/useFriends.js";
import socket from "../services/socket.js";
import { GlobalContext } from "./GlobalContext";

export const UserContext = createContext();

const UserContextProvider = ({ children }) => {
  const [userData, setUserData] = useState(null);
  const [isDataLoading, setIsDataLoading] = useState(true);

  // ✅ Call hook first
  const { data: friendsFromQuery = [], error, isLoading } = useFriends();

  // ✅ Now use it in state
  const [friendData, setFriendData] = useState(friendsFromQuery);
  const [lastMessageData, setLastMessageData] = useState({});
  const { backendUrl, token, navigate, setToken } = useContext(GlobalContext);

  // Fetch user data
  const getUserData = async () => {
    try {
      setIsDataLoading(true);
      const response = await axios(`${backendUrl}/api/user/getUserData`, {
        headers: { token },
      });
      if (response.data.success) {
        setUserData(response.data.user);
      } else {
        toast.error(response.data.message || "Failed to fetch user data");
      }
    } catch (error) {
      toast.error("Failed to fetch user data");
    } finally {
      setIsDataLoading(false);
    }
  };

  const getFriends = async (backendUrl, token) => {
    try {
      setIsDataLoading(true);
      const res = await axios.get(`${backendUrl}/api/user/getFriends`, {
        headers: {
          token: token,
        },
      });

      if (res.data.success) {
        setFriendData(res.data.friends || []);
      } else {
        toast.error(res.data.message || "Failed to fetch friends");
      }
    } catch (error) {
      console.error("Error fetching friends:", error);
      toast.error("An error occurred while fetching friends");
    } finally {
      setIsDataLoading(false);
    }
  };

  const getLastMessage = async (userId, friendId) => {
    try {
      const response = await axios.post(
        `${backendUrl}/api/messages/lastmessage`,
        { userId, friendId },
        { headers: { token } }
      );

      if (response.data.success) {
        return response.data;
      } else {
        toast.error(response.data.message || "Failed to fetch last message");
        return null;
      }
    } catch (error) {
      console.error("Error fetching last message:", error);
      toast.error("An error occurred while fetching the last message");
      return null;
    }
  };

  // Get user data on token change
  useEffect(() => {
    if (token) {
      getUserData();
      getFriends(backendUrl, token);
    }
  }, [token, backendUrl]);

  // Join socket room when user loaded
  useEffect(() => {
    if (userData) {
      socket.emit("joinRoom", userData._id);
    }
  }, [userData]);

  // Show error if friends query fails
  useEffect(() => {
    if (error) {
      toast.error("Failed to fetch friends data");
      console.error(error);
    }
  }, [error]);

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
      setFriendData([]);
      localStorage.clear();
      setToken(null);
      // Show success message
      toast.success(message);
      // Navigate to login
      navigate("/login");
    });

    return () => {
      socket.off("friendDeleted");
      socket.off("friendAdded");
      socket.emit("leaveUserRoom", userData?._id);
      socket.off("passwordReset");
    };
  }, []);

  useEffect(() => {
    const fetchLastMessages = async () => {
      for (const friend of friendsFromQuery) {
        await getLastMessage(userData?._id, friend._id)
          .then((msg) => {
            console.log("Last message for friend", friend._id, ":", msg);
            setLastMessageData((prev) => ({ ...prev, [friend._id]: msg }));
          })
          .catch((err) => {
            console.error(
              "Failed to get last message for friend",
              friend._id,
              err
            );
          });
      }
    };

    if (userData && friendsFromQuery.length > 0) {
      setIsDataLoading(true);
      fetchLastMessages();
    }
  }, [friendsFromQuery, userData]);

  useEffect(() => {
    if (!token) {
      setUserData(null);
      setFriendData([]);
      navigate("/login");
    }
  }, [token]);

  useEffect(() => {
    if (lastMessageData) {
      setIsDataLoading(false);
    }
  }, [lastMessageData]);
  const value = {
    userData,
    setUserData,
    friendData,
    setFriendData,
    isLoadingFriends: isLoading,
    isDataLoading,
    lastMessageData,
    setLastMessageData,
  };

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};

export default UserContextProvider;
