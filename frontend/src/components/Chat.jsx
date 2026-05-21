import { useContext, useEffect, useRef, useState } from "react";
import { getMessages } from "../api/messagesApi.js";
import MessageList from "./MessageList.jsx";
import MessageInput from "./MessageInput.jsx";
import socket from "../services/socket.js";
import { toast } from "react-toastify";
import API from "../api/index.js";
import { UserContext } from "../contexts/UserContext.jsx";
import { SOCKET_EVENTS } from "../utils/constants.js";

const chatMessagesCache = new Map();
const CHAT_CACHE_TTL_MS = 5 * 60 * 1000;

const getCacheKey = (userId, friendId) => `${userId}:${friendId}`;

const loadCachedMessages = (cacheKey) => {
  if (!cacheKey) return null;

  const memoryEntry = chatMessagesCache.get(cacheKey);
  if (memoryEntry && Date.now() - memoryEntry.updatedAt < CHAT_CACHE_TTL_MS) {
    return memoryEntry.messages;
  }

  try {
    const serialized = sessionStorage.getItem(`chatMessages:${cacheKey}`);
    if (!serialized) return null;

    const parsed = JSON.parse(serialized);
    if (!parsed || !Array.isArray(parsed.messages) || !parsed.updatedAt) {
      sessionStorage.removeItem(`chatMessages:${cacheKey}`);
      return null;
    }

    if (Date.now() - parsed.updatedAt >= CHAT_CACHE_TTL_MS) {
      sessionStorage.removeItem(`chatMessages:${cacheKey}`);
      return null;
    }

    chatMessagesCache.set(cacheKey, parsed);
    return parsed.messages;
  } catch {
    sessionStorage.removeItem(`chatMessages:${cacheKey}`);
    return null;
  }
};

const saveCachedMessages = (cacheKey, messages) => {
  if (!cacheKey) return;

  const entry = {
    messages,
    updatedAt: Date.now(),
  };

  chatMessagesCache.set(cacheKey, entry);

  try {
    sessionStorage.setItem(`chatMessages:${cacheKey}`, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors and keep in-memory cache.
  }
};

export default function Chat({ friendId, userId, friendData, onBlockUser, onBack }) {
  const { setFriendData, setUserData } = useContext(UserContext);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const optionsRef = useRef(null);
  const cacheKey = userId && friendId ? getCacheKey(userId, friendId) : null;
  const messagesContainerRef = useRef(null);
  const [page, setPage] = useState(0);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [noMoreOlder, setNoMoreOlder] = useState(false);

  // Get friend info
  const friend = typeof friendData === "object" && friendData._id ? friendData : {};
  const friendName = friend.name || "User";
  const isOnline = friend.isOnline === true || friend.isOnline === "true";
  const parsedLastSeen = friend.lastSeen ? new Date(friend.lastSeen) : null;
  const hasValidLastSeen = parsedLastSeen && !Number.isNaN(parsedLastSeen.getTime());
  const offlineLabel = hasValidLastSeen
    ? `Last seen ${parsedLastSeen.toLocaleString()}`
    : "Offline";

  useEffect(() => {
    if (!friendId || !userId) return;

    const cachedMessages = loadCachedMessages(cacheKey);
    if (cachedMessages) {
      setMessages(cachedMessages);
      setLoading(false);
      setPage(1);
      setNoMoreOlder((cachedMessages || []).length < 50);
    }

    // User is now viewing this chat
    socket.emit(SOCKET_EVENTS.JOIN_CHAT_ROOM, {
      myId: userId,
      friendId: friendId,
    });
    console.log(`📤 Emitted joinChatRoom - User ${userId} viewing chat with ${friendId}`);

    const fetchMessages = async () => {
      if (!cachedMessages) {
        setLoading(true);
      }

      try {
        const response = await getMessages(friendId, 1, 50);
        if (response.success) {
          const latestMessages = response.messages || [];
          setMessages(latestMessages);
          saveCachedMessages(cacheKey, latestMessages);
          setPage(1);
          setNoMoreOlder((response.messages || []).length < 50);
        }
      } catch (error) {
        console.error("Error fetching messages:", error);
      } finally {
        if (!cachedMessages) {
          setLoading(false);
        }
      }
    };

    fetchMessages();

    //  Emit when leaving chat
    return () => {
      socket.emit(SOCKET_EVENTS.LEAVE_CHAT_ROOM, {
        myId: userId,
        friendId: friendId,
      });
      console.log(`Emitted LeaveChatRoom - User ${userId} left chat with ${friendId}`);
    };
  }, [cacheKey, friendId, userId]);

  const handleClearChat = async () => {

    setClearing(true);
    try {
      const response = await API.message.clearChat(friendId);
      setMessages([]);
      saveCachedMessages(cacheKey, []);
      // Update friend list using previous state (friendData prop is a single object)
      setFriendData((prev) =>
        prev.map((f) =>
          f._id === friendId
            ? {
                ...f,
                lastMessage: {
                  content: "",
                  image: "",
                  timestamp: Date.now(),
                },
                unreadCount: 0,
              }
            : f
        )
      );
      console.log("Chat cleared successfully:", response);
    } catch (error) {
      console.error("Error clearing chat:", error);

    } finally {
      setClearing(false);
    }
  };

  const handleDelete = async (messageId) => {
    try {
      await API.message.deleteMessage(messageId);
      setMessages((prev) => {
        const updatedMessages = prev.filter((msg) => msg._id !== messageId);
        saveCachedMessages(cacheKey, updatedMessages);
        return updatedMessages;
      });
    } catch (error) {
      console.error("Error deleting message:", error);
    }
  }

  // Load older messages (pagination) when scrolling to top
  const loadOlderMessages = async () => {
    if (!friendId || loadingOlder || noMoreOlder) return;
    setLoadingOlder(true);
    try {
      const container = messagesContainerRef.current;
      const prevScrollHeight = container ? container.scrollHeight : null;
      const nextPage = page + 1;
      const response = await getMessages(friendId, nextPage, 50);
      if (response && response.success) {
        const older = response.messages || [];
        if (older.length === 0) {
          setNoMoreOlder(true);
        } else {
          setMessages((prev) => {
            const merged = [...older, ...prev];
            saveCachedMessages(cacheKey, merged);
            return merged;
          });
          setPage(nextPage);

          // preserve scroll position after prepend
          requestAnimationFrame(() => {
            if (container && prevScrollHeight != null) {
              const newScrollHeight = container.scrollHeight;
              container.scrollTop = newScrollHeight - prevScrollHeight;
            }
          });
        }
      }
    } catch (err) {
      console.error('Error loading older messages:', err);
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleBlockUser = async () => {
    try {
      const response = await API.friend.blockFriend(friendId);
      console.log("Block user response:", response);

      if (response.success && response.user) {
        // Update userData with the complete user object from backend
        setUserData(response.user);
        // Update friendData by removing the blocked user
        setFriendData((prevFriends) =>
          prevFriends.filter(f => f._id !== friendId)
        );
        // Close the chat window
        if (onBlockUser) {
          onBlockUser();
        }
      }
    } catch (error) {
      console.error("Error blocking user:", error);
    }
  }

  const handleDeleteFriend = async () => {
    try {
      const response = await API.friend.deleteFriend(friendId);
      console.log("Delete friend response:", response);

      if (response.success) {
        // Update userData with the complete user object from backend
        setUserData((prev) => ({
          ...prev,
          friends: prev.friends.filter((id) => id !== friendId),
        }));
        // Update friendData by removing the deleted friend
        setFriendData((prevFriends) =>
          prevFriends.filter(f => f._id !== friendId)
        );

        // Close the chat window
        if (onBlockUser) {
          onBlockUser();
        }
      }
    } catch (error) {
      console.error("Error deleting friend:", error);
      toast.error("Failed to delete friend");
    }
  }

  // Listen for real-time messages
  useEffect(() => {
    const handleNewMessage = async (messageData) => {
      console.log("New message received:", messageData);

      // Only add message if it's between the current user and selected friend
      if (messageData.sender.toString() !== friendId && messageData.receiver.toString() !== friendId) {
        console.log("Message is not for this chat, ignoring");
        return;
      }

      //  If message is from friend and chat is open, mark as READ
      if (messageData.sender !== userId) {
        console.log(`📨 Message from friend - marking as read`);
        // Mark as read on backend
        try {
          await API.message.markAsRead(friendId);
        } catch (error) {
          console.error("Error marking as read:", error);
        }
      }

      setMessages((prev) => {
        if (prev.some(msg => msg._id === messageData._id)) {
          return prev;
        }
        const updatedMessages = [...prev, messageData];
        saveCachedMessages(cacheKey, updatedMessages);

        // scroll to bottom so the user sees the new message
        requestAnimationFrame(() => {
          const container = messagesContainerRef.current;
          if (container) container.scrollTop = container.scrollHeight;
        });

        return updatedMessages;
      });
    };

    socket.on(SOCKET_EVENTS.NEW_MESSAGE, handleNewMessage);

    return () => {
      socket.off(SOCKET_EVENTS.NEW_MESSAGE, handleNewMessage);
    };
  }, [cacheKey, friendId, userId]);





  useEffect(() => {
    const handleMessageDeleted = (data) => {
      console.log("Message deleted:", data);
      setMessages((prev) => {
        const updatedMessages = prev.filter((msg) => msg._id !== data.messageId);
        saveCachedMessages(cacheKey, updatedMessages);
        return updatedMessages;
      });
    };

    const handleMessagesRead = (data) => {
      console.log("Messages marked nskjnkjsdnnjknkj as read:", data);
      setMessages((prev) => {
        const updatedMessages = prev.map((msg) => ({
          ...msg,
          isRead: true,
        }));
        saveCachedMessages(cacheKey, updatedMessages);
        return updatedMessages;
      });
    };

    socket.on(SOCKET_EVENTS.MESSAGE_DELETED, handleMessageDeleted);
    socket.on(SOCKET_EVENTS.MESSAGES_READ, handleMessagesRead);

    return () => {
      socket.off(SOCKET_EVENTS.MESSAGE_DELETED, handleMessageDeleted);
      socket.off(SOCKET_EVENTS.MESSAGES_READ, handleMessagesRead);
    };
  }, [cacheKey, friendId, userId]);

  // Handle click outside dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (optionsRef.current && !optionsRef.current.contains(event.target)) {
        setShowOptions(false);
      }
    };

    if (showOptions) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
  }, [showOptions]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-gray-500">Loading messages...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-0 h-full overflow-hidden bg-gray-50">
      {/* Chat Header with Friend Info */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 shadow-sm flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3 flex-1">
            {/* Mobile Back Button */}
            <button
              onClick={onBack}
              className="md:hidden p-2 -ml-2 text-gray-600 hover:bg-gray-100 rounded-full transition-colors flex-shrink-0"
              aria-label="Back to friends list"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            {/* Friend Avatar */}
            <div className="flex-shrink-0">
              <div className="w-12 h-12 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold text-lg">
                {friendData.avatar ? (
                  <img
                    src={friendData.avatar}
                    alt="Friend Avatar"
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  friendData.name ? friendData.name.charAt(0).toUpperCase() : "None"
                )}
              </div>
            </div>
            {/* Friend Info */}
            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-semibold text-gray-900 truncate">{friendName}</h2>
              <p className="text-sm text-gray-500">
                {isOnline ? (
                  <span className="flex items-center gap-1">
                    <span className="w-2 h-2 bg-green-500 rounded-full inline-block"></span>
                    Active now
                  </span>
                ) : (
                  <span>{offlineLabel}</span>
                )}
              </p>
            </div>
          </div>

          {/* Options Menu */}
          <div className="relative" ref={optionsRef}>
            <button
              onClick={() => setShowOptions(!showOptions)}
              className="p-2 hover:bg-gray-100 rounded-full transition text-gray-600"
              title="More options"
            >
              <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                <circle cx="12" cy="5" r="2" />
                <circle cx="12" cy="12" r="2" />
                <circle cx="12" cy="19" r="2" />
              </svg>
            </button>

            {/* Dropdown Menu */}
            {showOptions && (
              <div className="absolute right-0 mt-2 w-48 bg-white border border-gray-200 rounded-lg shadow-lg z-10">
                <button
                  onClick={() => {
                    handleClearChat();
                    setShowOptions(false);
                  }}
                  disabled={clearing || messages.length === 0}
                  className="w-full text-left px-4 py-2 hover:bg-gray-100 text-red-600 hover:text-red-700 disabled:text-gray-400 disabled:hover:bg-white transition text-sm font-medium"
                >
                  {clearing ? "Clearing..." : " Clear Chat"}
                </button>
                <div className="border-t border-gray-200"></div>
                <button
                  onClick={() => {
                    handleDeleteFriend();
                    setShowOptions(false);
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-gray-100 text-orange-600 hover:text-orange-700 transition text-sm font-medium"
                >
                  Delete Friend
                </button>
                <div className="border-t border-gray-200"></div>
                <button
                  onClick={() => {
                    handleBlockUser();
                    setShowOptions(false);
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-gray-100 text-red-700 hover:text-red-800 transition text-sm font-medium"
                >
                  Block User
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Messages and Input */}
      <MessageList
        ref={messagesContainerRef}
        messages={messages}
        userId={userId}
        onDelete={handleDelete}
        onLoadMore={loadOlderMessages}
        loadingOlder={loadingOlder}
      />
      <MessageInput friendId={friendId} userId={userId} setMessages={setMessages} />
    </div>
  );
}