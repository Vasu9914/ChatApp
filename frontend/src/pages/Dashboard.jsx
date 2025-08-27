import { useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { use, useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import AddFriendModal from "../components/AddFriendModal.jsx";
import Chat from "../components/Chat.jsx";
import { GlobalContext } from "../contexts/GlobalContext.jsx";
import { MessageContext } from "../contexts/messageContext.jsx";
import { UserContext } from "../contexts/UserContext.jsx";
import { useDeleteFriendMutation } from "../hooks/useDeleteFriend.js";
import { useDeleteMessage } from "../hooks/useDeleteMessage.js"; // mutation hook for deleting messages
import { useEditMessage } from "../hooks/useEditMessage.js"; // mutation hook for editing messages
import { useMessages } from "../hooks/useFriends.js"; // ideally rename to useMessages.js
import { useMarkAsRead } from "../hooks/useMarkAsRead.js"; // mutation hook for marking messages as read
import { useSendMessage } from "../hooks/useSendMessage.js"; // mutation hook for sending messages
import useSocketStatus from "../hooks/useSocketStatus.js";
import socket from "../services/socket.js";
const Dashboard = () => {
  const {
    friendData,
    userData,
    lastMessageData,
    setLastMessageData,
    isDataLoading,
    isLoadingFriends,
  } = useContext(UserContext);
  const { backendUrl, navigate, token } = useContext(GlobalContext);
  const queryClient = useQueryClient();

  // Use socket status for connection management
  useSocketStatus();

  const [selectedFriend, setSelectedFriend] = useState(null);
  const [message, setMessage] = useState("");
  const [showAddFriendModal, setShowAddFriendModal] = useState(false);
  const [isFriendMenuOpen, setIsFriendMenuOpen] = useState(false);
  // Forwarding states
  const [isForwardingMode, setIsForwardingMode] = useState(false);
  const [selectedMessages, setSelectedMessages] = useState([]);
  const [showForwardModal, setShowForwardModal] = useState(false);
  const {
    data: messages = [],
    isLoading,
    error,
  } = useMessages(selectedFriend?._id);
  const [activeChatId, setActiveChatId] = useState(null);
  const { ForwardingMessage, setForwardingMessage } =
    useContext(MessageContext);
  const [messageidDropdown, setMessageidDropdown] = useState(null);
  const [selectedOption, setSelectedOption] = useState(null);
  const [messageid, setMessageid] = useState(null);
  const [isAddOptionOpen, setIsAddOptionOpen] = useState(false);
  const [OnlineStatus, setOnlineStatus] = useState(false);
  const [lastSeen, setLastSeen] = useState(null);
  const sendMessageMutation = useSendMessage();
  const markAsReadMutation = useMarkAsRead();
  const deleteMessageMutation = useDeleteMessage();
  const editMessageMutation = useEditMessage();
  const deleteFriendMutation = useDeleteFriendMutation();
  const options = ["delete", "copy"];
  const currentFriend = friendData.find((f) => f._id === activeChatId);
  const [searchTerm, setSearchTerm] = useState("");
  const [conversation, setConversation] = useState([]);
  const filteredFriends = friendData.filter((friend) =>
    friend.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const OnlineStatusCheck = async (friendId) => {
    try {
      const response = await axios.post(
        `${backendUrl}/api/user/getOnlineStatus`,
        { userId: friendId },
        { headers: { token } }
      );

      if (response.data.success) {
        setOnlineStatus(response.data.isOnline);
        setLastSeen(response.data.lastSeen); // Update lastSeen state
      } else {
        toast.error(response.data.message || "Failed to fetch online status");
      }
    } catch (error) {
      console.error("Error fetching online status:", error);
      toast.error("Failed to fetch online status");
    }
  };

  const clearChat = async () => {
    try {
      const response = await axios.delete(
        `${backendUrl}/api/messages/clearchat`,
        {
          headers: { token },
          data: { friendId: selectedFriend._id },
        }
      );
      if (response.data.success) {
        toast.success("Chat cleared successfully");
        queryClient.invalidateQueries(["messages", selectedFriend._id]);
      } else {
        toast.error(response.data.message || "Failed to clear chat");
      }
    } catch (error) {
      console.error("Error clearing chat:", error);
      toast.error("Failed to clear chat");
    }
  };
  const handleSendMessage = () => {
    if (message.trim() && selectedFriend) {
      const trimmedMessage = message.trim();

      sendMessageMutation.mutate(
        {
          receiverId: selectedFriend._id,
          content: message,
          image: "",
        },
        {
          onSuccess: () => setMessage(""),
          onError: () => alert("Failed to send message"),
        }
      );
    }
  };
  const toggleFriendMenu = () => {
    setIsFriendMenuOpen((prev) => !prev);
  };

  const handleDeleteFriend = (friendId) => {
    deleteFriendMutation.mutate(friendId, {
      onSuccess: () => {
        setSelectedFriend(null);
        navigate("/dashboard");
      },
      onError: (error) => {
        console.error("Delete friend error:", error);
        toast.error("Failed to delete friend");
      },
    });
  };

  useEffect(() => {
    if (selectedFriend) {
      markAsReadMutation.mutate(selectedFriend._id);
      //here clear options and messageidDropdown
      setSelectedOption(null);
      setMessageidDropdown(null);
      setMessageid(null);
      //oprion
      setIsFriendMenuOpen(false);
    }
  }, [selectedFriend]);

  useEffect(() => {
    if (selectedFriend) {
      OnlineStatusCheck(selectedFriend._id);
      setLastMessageData((prev) => ({
        ...prev,
        [selectedFriend._id]: { ...prev[selectedFriend._id], unreadCount: 0 },
      }));
    }
  }, [selectedFriend]);

  useEffect(() => {
    // New message event
    socket.on("newMessage", (message) => {
      // Only invalidate the current chat if it's the active one
      if (
        selectedFriend &&
        message.sender === selectedFriend._id &&
        message.receiver === selectedFriend._id
      ) {
        queryClient.invalidateQueries(["messages", selectedFriend._id]);
      }

      // Update last message data immediately without waiting for query
      if (
        selectedFriend &&
        message.sender != selectedFriend?._id &&
        message.receiver !== selectedFriend?._id
      ) {
        setLastMessageData((prev) => ({
          ...prev,
          [message.sender]: {
            ...prev[message.sender],
            lastMessage: message,
            unreadCount: (prev[message.sender]?.unreadCount || 0) + 1,
          },
        }));
      }
    });

    // Messages read event
    socket.on("messagesRead", ({ friendId, userId }) => {
      // Only invalidate if it's the current active chat
      if (selectedFriend && selectedFriend._id === friendId) {
        queryClient.invalidateQueries(["messages", friendId]);
      }
    });

    // Message

    // Update your socket event handler
    socket.on("statusChanged", (statusUpdate) => {
      const { userId, isOnline, lastSeen } = statusUpdate;
      // Remove toast notification to reduce UI blocking
      if (selectedFriend && selectedFriend._id === userId) {
        setOnlineStatus(isOnline);
        setLastSeen(lastSeen); // Always update lastSeen when status changes

        // Also update the selectedFriend's lastSeen in local state
        setSelectedFriend((prev) => ({
          ...prev,
          isOnline,
          lastSeen,
        }));
      }
    });

    return () => {
      socket.off("newMessage");
      // socket.off("messagesRead");
      socket.off("statusChanged");
    };
  }, [selectedFriend, setLastMessageData]);

  const SingleTick = () => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
    >
      <path d="M20 6L9 17l-5-5" />
    </svg>
  );
  const DoubleTick = () => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      fill="none"
      stroke="#4FC3F7" /* WhatsApp blue color for read ticks */
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
    >
      <path d="M1 13l4 4L14 8" />
      <path d="M10 13l4 4 9-12" />
    </svg>
  );

  // this called when

  // Show loading screen while data is loading
  if (isDataLoading || isLoadingFriends || !userData) {
    return (
      <div className="flex h-screen bg-gray-100">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-green-500 mb-4"></div>
            <h2 className="text-xl font-semibold text-gray-700 mb-2">
              Loading Chat...
            </h2>
            <p className="text-gray-500">Please wait while we load your data</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar - Friends List */}
      <div className="w-80 bg-white border-r border-gray-300 flex flex-col">
        <div className="p-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-800">
            Chats
            <span className="text-sm">{userData?.email}</span>
          </h2>
          <div className="relative">
            {/* Button to toggle menu */}
            <button
              onClick={() => setIsAddOptionOpen((prev) => !prev)}
              className="p-2 rounded-full hover:bg-gray-100"
            >
              ⋮ {/* 3 dots */}
            </button>

            {/* Dropdown menu */}
            {isAddOptionOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg z-50">
                <button
                  className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                  onClick={() => {
                    setShowAddFriendModal(true);
                    setIsAddOptionOpen(false);
                  }}
                >
                  Add Friend
                </button>
                <button
                  className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                  onClick={() => {
                    setIsAddOptionOpen(false);
                    navigate("/profile");
                  }}
                >
                  Profile
                </button>
              </div>
            )}
          </div>
        </div>
        <div className="p-3">
          <input
            type="text"
            placeholder="Search or start new chat"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:bg-white"
          />
        </div>
        <div className="flex-1 overflow-y-auto">
          {isDataLoading || isLoadingFriends ? (
            <div className="p-4 text-center">
              <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-green-500 mb-2"></div>
              <p className="text-gray-500 text-sm">Loading friends...</p>
            </div>
          ) : friendData.length === 0 ? (
            <div className="p-4 text-center text-gray-500">
              No friends found
            </div>
          ) : (
            friendData.map((friend) => (
              <div
                key={friend._id}
                className={`flex items-center px-4 py-3 cursor-pointer transition-all duration-200 border-l-4 ${
                  selectedFriend?._id === friend._id
                    ? "bg-green-50 border-l-green-500 shadow-sm scale-[1.02] animate-pulse-subtle"
                    : "border-l-transparent hover:bg-gray-50 hover:border-l-gray-300 hover:scale-[1.01]"
                }`}
                onClick={() => {
                  setSelectedFriend(friend);
                }}
              >
                <div className="relative">
                  <img
                    src={friend.avatar || "default-avatar.png"}
                    alt={friend.name}
                    className={`w-12 h-12 rounded-full object-cover transition-all duration-200 ${
                      selectedFriend?._id === friend._id
                        ? "ring-2 ring-green-400 ring-offset-2"
                        : ""
                    }`}
                  />
                  {/* Online status indicator */}
                  <div
                    className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${
                      selectedFriend?._id === friend._id
                        ? "bg-green-400"
                        : "bg-green-400"
                    }`}
                  ></div>
                </div>
                <div className="ml-3 flex-1 min-w-0">
                  <h3
                    className={`text-sm font-medium truncate ${
                      selectedFriend?._id === friend._id
                        ? "text-green-700 font-semibold"
                        : "text-gray-900"
                    }`}
                  >
                    {friend.name}
                    {friend.email}
                  </h3>
                  <p
                    className={`text-xs truncate mt-1 ${
                      selectedFriend?._id === friend._id
                        ? "text-green-600"
                        : "text-gray-500"
                    }`}
                  >
                    {/* {friend.status || "Hey there! I am using ChatApp"} */}
                    {lastMessageData[friend._id] &&
                    lastMessageData[friend._id].lastMessage?.content
                      ? lastMessageData[friend._id].lastMessage.content
                          ?.length > 30
                        ? lastMessageData[friend._id].lastMessage.content.slice(
                            0,
                            30
                          ) + "..."
                        : lastMessageData[friend._id].lastMessage.content
                      : "No messages yet"}
                    {lastMessageData[friend._id] &&
                      lastMessageData[friend._id].image && (
                        <span className="italic"> [Image]</span>
                      )}
                  </p>
                </div>

                {/* Unread message badge - only show when data is loaded */}
                <div className="flex flex-col items-end ml-2">
                  <span className="text-xs text-gray-400">
                    {!isDataLoading &&
                      lastMessageData[friend._id] &&
                      lastMessageData[friend._id].unreadCount &&
                      lastMessageData[friend._id].unreadCount > 0 && (
                        <span className="bg-green-500 text-white rounded-full px-2 py-1 text-xs font-semibold">
                          {lastMessageData[friend._id].unreadCount}
                        </span>
                      )}
                  </span>
                  {/* <div
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold transition-all duration-200 ${
                      selectedFriend?._id === friend._id
                        ? "bg-green-600 text-white"
                        : "bg-green-500 text-white"
                    }`}
                  >
                    
                  </div> */}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col h-full">
        {selectedFriend ? (
          <div className="flex-1 flex flex-col h-full">
            {/* Chat Header */}
            <div className="bg-gray-50 border-b border-gray-200 px-4 py-3 flex items-center justify-between">
              <div className="flex items-center">
                <div className="relative">
                  <img
                    src={selectedFriend.avatar || "default-avatar.png"}
                    alt={selectedFriend.name}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-400 rounded-full border-2 border-white"></div>
                </div>
                <div className="ml-3">
                  <h3 className="text-lg font-medium text-gray-900">
                    {selectedFriend.name}
                  </h3>
                  <p className="text-sm text-gray-500">
                    <span>
                      {OnlineStatus
                        ? "Online"
                        : `Last seen: ${new Date(lastSeen).toLocaleTimeString(
                            [],
                            {
                              hour: "2-digit",
                              minute: "2-digit",
                              hour12: true,
                            }
                          )}`}
                    </span>
                  </p>
                </div>
              </div>

              <div className="relative">
                <button
                  onClick={toggleFriendMenu}
                  className="p-2 rounded-full hover:bg-gray-100"
                >
                  ⋮
                </button>

                {isFriendMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg z-50 border">
                    <button
                      className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                      onClick={() => {
                        // Add clear chat functionality
                        setIsFriendMenuOpen(false);
                        setLastMessageData((prev) => ({
                          ...prev,
                          [selectedFriend._id]: {
                            ...prev[selectedFriend._id],
                            lastMessage: null,
                            unreadCount: 0,
                          },
                        }));

                        clearChat();
                      }}
                    >
                      Clear Chat
                    </button>
                    <button
                      className="block px-4 py-2 text-sm text-red-600 hover:bg-gray-100 w-full text-left"
                      onClick={() => {
                        handleDeleteFriend(selectedFriend._id);
                        setIsFriendMenuOpen(false);
                      }}
                    >
                      Delete Friend
                    </button>
                  </div>
                )}
              </div>
            </div>

            <Chat
              friendId={selectedFriend._id}
              userId={userData?._id} // Pass userId to Chat component
            />
          </div>
        ) : (
          /* Welcome Screen */
          <div className="flex-1 flex items-center justify-center bg-gray-50">
            <div className="text-center">
              <h2 className="text-2xl font-medium text-gray-900 mb-2">
                Welcome to Chat App
              </h2>
              <p className="text-gray-500">
                Select a friend from the sidebar to start chatting
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Add Friend Modal */}
      <AddFriendModal
        isOpen={showAddFriendModal}
        onClose={() => setShowAddFriendModal(false)}
      />

      {/* Click outside to close friend menu */}
      {isFriendMenuOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setIsFriendMenuOpen(false)}
        />
      )}
    </div>
  );
};

export default Dashboard;
