import { createContext, useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { getUserData as getUserDataAPI } from "../api/userApi.js";
import { getLastMessage } from "../api/messagesApi.js";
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
        await getFriendLastMessage(friends);
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
    } finally {
      setIsDataLoading(false);
    }
  };

  const getFriendLastMessage = async (friends = []) => {
    try {
      const response = await getLastMessage();
      if (response.success) {
        console.log("Last message fetched:", response);

        const sourceFriends = friends.length > 0 ? friends : friendData;

        setFriendData(
          sourceFriends.map((friend) => {
            if (response.lastMessages && response.lastMessages[friend._id]) {
              return {
                ...friend,
                lastMessage: response.lastMessages[friend._id],
                unreadCount: response.unreadCounts
                  ? response.unreadCounts[friend._id] || 0
                  : 0,
              };
            }
            return { ...friend, lastMessage: null, unreadCount: 0 };
          })
        );
        
      } else {
    
        return null;
      }
    } catch (error) {
      console.error("Error fetching last message:", error);
      return null;
    }
  };

  // Function to reset unread count when chat is opened
  const resetUnreadCount = (friendId, unreadCount = 0) => {
    setFriendData((prevFriends) =>
      prevFriends.map((friend) => {
        if (friend._id === friendId) {
          return {
            ...friend,
            unreadCount,
          };
        }
        return friend;
      })
    );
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
    }
  }, [userData]);

  useEffect(() => {
    socket.on(SOCKET_EVENTS.FRIEND_DELETED, (data) => {
      const { friendId } = data;

      setFriendData((prevFriends) =>
        prevFriends.filter((friend) => friend._id !== friendId)
      );
    });

    socket.on(SOCKET_EVENTS.FRIEND_ADDED, (data) => {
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

    socket.on(SOCKET_EVENTS.PASSWORD_RESET, (data) => {
      console.log("passwordReset event received:", data);
      const { message } = data;
      logout(message);
    });

    socket.on(SOCKET_EVENTS.FORCE_LOGOUT, (data) => {
      const { message } = data || {};
      logout(message);
    });

    socket.on(SOCKET_EVENTS.UPDATE_LAST_MESSAGE,(data)=>{
      console.log("updatelastmessage event received:", data);
      console.log("Looking for friendId:", data.friendId);
      
      if (!data.friendId) {
        console.error("No friendId in updatelastmessage event data!");
        return;
      }
      
      setFriendData((prevFriends) => {
      
        return prevFriends.map((friend) => {
          if (friend._id === data.friendId) {
            console.log("Updating lastMessage for friend:", friend.name);
            const nextUnreadCount =
              typeof data.unreadCount === "number"
                ? data.unreadCount
                : data.isCurrentlyViewing
                  ? 0
                  : (friend.unreadCount || 0) + 1;

            return {
              ...friend,
              lastMessage: {
                content: data.content || "",
                image: data.image || "",
                timestamp: data.timestamp || new Date().toISOString(),
              },
              unreadCount: nextUnreadCount,
            };
          }
          return friend;
        });
      });
    });

   



    // Handle friend request rejection notifications
    socket.on(SOCKET_EVENTS.FRIEND_REQUEST_REJECTED, (data) => {
      
      
      // Update user data to remove from sent requests
      setUserData((prev) => ({
        ...prev,
        sentRequests: prev.sentRequests.filter(request => request._id !== data.friendId)
      }));

      toast.info("Your friend request was declined");
    });

    // Handle friend request cancellations (sender withdrew request)
    socket.on(SOCKET_EVENTS.FRIEND_REQUEST_CANCELLED, (data) => {
      // Remove from pendingRequests if present
      setUserData((prev) => ({
        ...prev,
        pendingRequests: (prev.pendingRequests || []).filter(req => req._id !== data.friendId)
      }));

      toast.info('A friend request was cancelled');
    });

    // Handle incoming friend requests
    socket.on(SOCKET_EVENTS.FRIEND_REQUEST_RECEIVED, (data) => {
      
      const { friend } = data;
      
      // Update user data to add to pending requests
      setUserData((prev) => ({
        ...prev,
        pendingRequests: [...(prev.pendingRequests || []), friend]
      }));

      toast.info(`${friend.name} sent you a friend request`);
    });

    // Handle friend request sent confirmation
    socket.on(SOCKET_EVENTS.FRIEND_REQUEST_SENT, (data) => {
      console.log("Friend request sent:", data);
      const { friend } = data;
      
      // Update user data to add to sent requests
      setUserData((prev) => ({
        ...prev,
        sentRequests: [...(prev.sentRequests || []), friend]
      }));      
    });

    // Handle user unblocked (someone unblocked you)
    socket.on(SOCKET_EVENTS.USER_UNBLOCKED, (data) => {
      console.log("You were unblocked by:", data.user.name);
      const { user } = data;
      
      // Add the user who unblocked you to your friends list in real-time
      setFriendData((prevFriends) => {
        const exists = prevFriends.some(f => f._id === user._id);
        if (!exists) {
          return [...prevFriends, user];
        }
        return prevFriends;
      });
      
      // Update user data
      setUserData((prev) => ({
        ...prev,
        friends: [...(prev.friends || []), user]
      }));
      
    });

    // Handle user blocked (someone blocked you)
    socket.on(SOCKET_EVENTS.USER_BLOCKED, (data) => {
      console.log("You were blocked by:", data.user.name);
      const { userId } = data;
      
      // Remove the user who blocked you from your friends list in real-time
      setFriendData((prevFriends) => 
        prevFriends.filter(f => f._id !== userId)
      );
      
      // Update user data
      setUserData((prev) => ({
        ...prev,
        friends: (prev.friends || []).filter(f => f._id !== userId)
      }));
      
    });

    // Handle friend request accepted (when someone accepts your request)
    socket.on(SOCKET_EVENTS.FRIEND_REQUEST_ACCEPTED, (data) => {
      console.log("Friend request accepted by:", data.friend.name);
      const { friend } = data;
      
      // Add the user to your friends list in real-time
      setFriendData((prevFriends) => {
        const exists = prevFriends.some(f => f._id === friend._id);
        if (!exists) {
          return [...prevFriends, friend];
        }
        return prevFriends;
      });
      
      // Update user data - remove from sentRequests and add to friends
      setUserData((prev) => ({
        ...prev,
        friends: [...(prev.friends || []), friend],
        sentRequests: (prev.sentRequests || []).filter(req => req._id !== friend._id)
      }));
      
      toast.success(`${friend.name} accepted your friend request!`);
    });

    return () => {
      socket.off(SOCKET_EVENTS.FRIEND_DELETED);
      socket.off(SOCKET_EVENTS.FRIEND_ADDED);
      socket.off(SOCKET_EVENTS.USER_UNBLOCKED);
      socket.off(SOCKET_EVENTS.USER_BLOCKED);
      socket.off(SOCKET_EVENTS.FRIEND_REQUEST_ACCEPTED);
      socket.emit(SOCKET_EVENTS.LEAVE_ROOM, userData?._id);
      socket.off(SOCKET_EVENTS.PASSWORD_RESET);
      socket.off(SOCKET_EVENTS.FORCE_LOGOUT);
      socket.off(SOCKET_EVENTS.UPDATE_LAST_MESSAGE);
      socket.off(SOCKET_EVENTS.FRIEND_REQUEST_REJECTED);
      socket.off(SOCKET_EVENTS.FRIEND_REQUEST_CANCELLED);
      socket.off(SOCKET_EVENTS.FRIEND_REQUEST_RECEIVED);
      socket.off(SOCKET_EVENTS.FRIEND_REQUEST_SENT);
    };
  }, []);

  const value = {
    userData,
    setUserData,
    friendData,
    setFriendData,
    isDataLoading,
    isLoadingFriends: isDataLoading,
    resetUnreadCount, // Add this function to context
  };

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};

export default UserContextProvider;
