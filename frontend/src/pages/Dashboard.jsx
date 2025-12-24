import { useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
  FiMoreVertical,
  FiUser,
  FiLogOut,
  FiPlus,
  FiSearch,
  FiRefreshCw,
  FiCheck,
  FiX,
  FiTrash2,
  FiSlash
} from "react-icons/fi";
import {
  blockFriend,
  getOnlineStatus,
  unblockFriend,
  FriendRequestResponse,
  getAllRequests
} from "../api/friendApi.js";
import { clearChat as clearChatAPI } from "../api/messagesApi.js";
import AddFriendModal from "../components/AddFriendModal.jsx";
import Chat from "../components/Chat.jsx";
import { GlobalContext } from "../contexts/GlobalContext.jsx";
import { UserContext } from "../contexts/UserContext.jsx";
import { deleteFriend } from "../api/friendApi.js";
import { markAsRead } from "../api/messagesApi.js";
import socket from "../services/socket.js";
const Dashboard = () => {
  const { friendData, userData, isLoadingFriends, setUserData, resetUnreadCount,setFriendData } =
    useContext(UserContext);
  const { setToken } = useContext(GlobalContext);

  const { navigate } = useContext(GlobalContext);

  const [selectedFriend, setSelectedFriend] = useState(null);
  const [message, setMessage] = useState("");
  const [showAddFriendModal, setShowAddFriendModal] = useState(false);
  const [isFriendMenuOpen, setIsFriendMenuOpen] = useState(false);
  const [activeChatId, setActiveChatId] = useState(null);
  const [messageidDropdown, setMessageidDropdown] = useState(null);
  const [selectedOption, setSelectedOption] = useState(null);
  const [messageid, setMessageid] = useState(null);
  const [isAddOptionOpen, setIsAddOptionOpen] = useState(false);
  const [OnlineStatus, setOnlineStatus] = useState(false);
  const [lastSeen, setLastSeen] = useState(null);
  const [allFriendData, setAllFriendData] = useState(friendData);
  const [searchTerm, setSearchTerm] = useState("");

  const [activeTab, setActiveTab] = useState("friends");
  const [requestsData, setRequestsData] = useState({
    pendingRequests: [],
    sentRequests: []
  });
  const [isLoadingRequests, setIsLoadingRequests] = useState(false);
  const [needsRequestsRefresh, setNeedsRequestsRefresh] = useState(false);

  const clearChat = async () => {
    try {
      const response = await clearChatAPI(selectedFriend._id);
      if (response.success) {
        toast.success("Chat cleared successfully");
      } else {
        toast.error(response.message || "Failed to clear chat");
      }
    } catch (error) {
      console.error("Error clearing chat:", error);
      toast.error("Failed to clear chat");
    }
  };

  const toggleFriendMenu = () => {
    setIsFriendMenuOpen((prev) => !prev);
  };

  const handleDeleteFriend = async (friendId) => {
    try {
      const res = await deleteFriend(friendId);
      if (res?.success) {
        toast.success(res.message || "Friend deleted");
        setSelectedFriend(null);
        navigate("/");
      } else {
        toast.error(res?.message || "Failed to delete friend");
      }
    } catch (error) {
      console.error("Delete friend error:", error);
      toast.error("Failed to delete friend");
    }
  };

  const fetchRequests = async () => {
    try {
      setIsLoadingRequests(true);
      const response = await getAllRequests();
      if (response.success) {
        setRequestsData({
          pendingRequests: response.pendingRequests || [],
          sentRequests: response.sentRequests || []
        });
        setNeedsRequestsRefresh(false); // Reset refresh flag after successful fetch
      } else {
        toast.error("Failed to fetch requests");
      }
    } catch (error) {
      console.error("Error fetching requests:", error);
      toast.error("Failed to fetch requests");
    } finally {
      setIsLoadingRequests(false);
    }
  };

  const FriendRequestResponseCall = async (friendId, action) => {
    try {
      const response = await FriendRequestResponse(friendId, action);
      if (response.success) {
        toast.success(`Friend request ${action}ed successfully`);
        
        if (action === 'accept') {

          console.log("response:", response);

          // Add the new friend to the friends list

          // console.log("Adding new friend to friendData:", response.friend);
          setFriendData((prevFriends) => [...prevFriends, {
            ...response.friend, 
            lastMessage: null, 
            unreadCount: 0
          }]);
          
          // Update user data to reflect the changes
          setUserData((prev) => ({
            ...prev,
            friends: [...prev.friends, response.friend._id],
            pendingRequests: prev.pendingRequests.filter(request => request._id !== friendId)
          }));

          // Update local requests data
          setRequestsData((prev) => ({
            ...prev,
            pendingRequests: prev.pendingRequests.filter(request => request._id !== friendId)
          }));
        } else if (action === 'reject') {
          // Update user data to remove from pending requests
          setUserData((prev) => ({
            ...prev,
            pendingRequests: prev.pendingRequests.filter(request => request._id !== friendId)
          }));

          // Update local requests data
          setRequestsData((prev) => ({
            ...prev,
            pendingRequests: prev.pendingRequests.filter(request => request._id !== friendId)
          }));
        }

        // Optionally refresh requests data after action
        // fetchRequests();
      } else {
        toast.error(response.message || `Failed to ${action} friend request`);
      }
    } catch (error) {
      console.error("Error handling friend request:", error);
      toast.error("Failed to handle friend request");
    }
  };

  useEffect(() => {
    if (selectedFriend) {
      markAsRead(selectedFriend._id).catch((err) =>
        console.error("markAsRead error", err)
      );
      setSelectedOption(null);
      setMessageidDropdown(null);
      setMessageid(null);
      setIsFriendMenuOpen(false);
    }
  }, [selectedFriend]);
  useEffect(() => {
    socket.on("statusChanged", (statusUpdate) => {
      const { userId, isOnline, lastSeen } = statusUpdate;

      if (selectedFriend && selectedFriend._id === userId) {
        setOnlineStatus(isOnline);
        setLastSeen(lastSeen);

        setSelectedFriend((prev) => ({
          ...prev,
          isOnline,
          lastSeen,
        }));
      }
    });
    return () => {
      socket.off("statusChanged");
    };
  }, [selectedFriend]);

  // Socket events for friend requests - REAL-TIME UPDATES
  useEffect(() => {
    socket.on("friendRequestReceived", (data) => {
      console.log("Dashboard: Friend request received", data);
      const { friend } = data;
      
      // Update local requests data if currently on requests tab
      if (activeTab === "requests") {
        setRequestsData((prev) => ({
          ...prev,
          pendingRequests: [...prev.pendingRequests, friend]
        }));
      } else {
        // If not on requests tab, we'll refresh when they switch to it
        console.log("Request received while not on requests tab - will refresh when tab is accessed");
        setNeedsRequestsRefresh(true);
      }
    });

    socket.on("friendRequestSent", (data) => {
      console.log("Dashboard: Friend request sent", data);
      const { friend } = data;
      
      // Update local requests data if currently on requests tab  
      if (activeTab === "requests") {
        setRequestsData((prev) => ({
          ...prev,
          sentRequests: [...prev.sentRequests, friend]
        }));
      } else {
        setNeedsRequestsRefresh(true);
      }
    });

    socket.on("friendRequestAccepted", (data) => {
      console.log("Dashboard: Friend request accepted", data);
      
      // Update local requests data if currently on requests tab
      if (activeTab === "requests") {
        setRequestsData((prev) => ({
          ...prev,
          sentRequests: prev.sentRequests.filter(request => request._id !== data.friend._id)
        }));
      } else {
        setNeedsRequestsRefresh(true);
      }
    });

    socket.on("friendRequestRejected", (data) => {
      console.log("Dashboard: Friend request rejected", data);
      
      // Update local requests data if currently on requests tab
      if (activeTab === "requests") {
        setRequestsData((prev) => ({
          ...prev,
          sentRequests: prev.sentRequests.filter(request => request._id !== data.friendId)
        }));
      } else {
        setNeedsRequestsRefresh(true);
      }
    });

    return () => {
      socket.off("friendRequestReceived");
      socket.off("friendRequestSent");
      socket.off("friendRequestAccepted");
      socket.off("friendRequestRejected");
    };
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === "friends") {
      setAllFriendData(friendData);
    } else if (activeTab === "requests") {
      // Fetch fresh requests data when switching to requests tab
      // Or if we received events while on other tabs
      if (needsRequestsRefresh || requestsData.pendingRequests.length === 0) {
        fetchRequests();
        setNeedsRequestsRefresh(false);
      }
    } else {
      setAllFriendData(blockedFriends);
    }
  }, [activeTab, needsRequestsRefresh]);

  const updateChanges = (data, method) => {
    console.log("Update changes:", data, method);
    if (method == "block") {
      setUserData((prev) => ({
        ...prev,
        blockedUsers: [...prev.blockedUsers, data._id],
      }));
    } else if (method == "unblock") {
      setUserData((prev) => ({
        ...prev,
        blockedUsers: prev.blockedUsers.filter((id) => id !== data._id),
      }));
    } else if (method == "deleted") {
      setUserData((prev) => ({
        ...prev,
        friends: prev.friends.filter((id) => id !== data),
      }));
    }
  };

  const handleBlockUser = async (friendId) => {
    try {
      const response = await blockFriend(friendId);
      console.log("Block user response:", response);
      if (response.success) {
        toast.success("User blocked successfully");
        // queryClient.invalidateQueries(["friends"]);
        updateChanges(response.user, "block");
      } else {
        toast.error(response.message || "Failed to block user");
      }
    } catch (error) {
      console.error("Error blocking user:", error);
      toast.error("Failed to block user");
    }
  };

  const handleUnblockUser = async (friendId) => {
    try {
      const response = await unblockFriend(friendId);
      if (response.success) {
        toast.success("User unblocked successfully");
        updateChanges(response.user, "unblock");
      } else {
        toast.error(response.message || "Failed to unblock user");
      }
    } catch (error) {
      console.error("Error unblocking user:", error);
      toast.error("Failed to unblock user");
    }
  };

  const fetchOnlineStatus = async (friendId) => {
    try {
      const response = await getOnlineStatus(friendId);
      if (response.success) {
        setOnlineStatus(response.isOnline);
        setLastSeen(response.lastSeen);
      } else {
        toast.error(response.message || "Failed to fetch online status");
      }
    } catch (error) {
      console.error("Error fetching online status:", error);
      toast.error("Failed to fetch online status");
    }
  };


 

  useEffect(() => {
    if (selectedFriend) {
      fetchOnlineStatus(selectedFriend._id);
    }
  }, [selectedFriend]);

  if (!userData) {
    return (
      <div className="flex h-screen bg-gradient-to-br from-gray-50 to-gray-200">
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

  // Filter out blocked users and apply search term (only by name)
  const filteredFriends = friendData
    .filter((friend) => !userData.blockedUsers?.includes(friend._id))
    .filter((friend) => {
      if (!searchTerm || searchTerm.trim() === "") return true;
      const q = searchTerm.trim().toLowerCase();
      const name = (friend.name || "").toLowerCase();
      return name.includes(q);
    });

  const blockedFriends = friendData.filter((friend) =>
    userData.blockedUsers?.includes(friend._id)
  );



  return (
    <div className="flex h-screen bg-gradient-to-br from-gray-50 to-gray-200">
      {/* Sidebar - Friends List */}
      <div className="w-80 bg-white/90 backdrop-blur border-r border-gray-200 flex flex-col shadow-sm">
        {/* Tabs for Friends / Blocked Friends */}
        <div className="flex flex-row border-b border-gray-200">
          <button
            className={`flex-1 py-2 text-center font-semibold ${
              activeTab === "friends"
                ? "border-b-2 border-green-500 text-green-700 bg-gray-50"
                : "text-gray-500 bg-white"
            }`}
            onClick={() => {
              setActiveTab("friends");
              setSelectedFriend(null); // Clear selection when switching tabs
            }}
          >
            Friends
          </button>
          <button
            className={`flex-1 py-2 text-center font-semibold ${
              activeTab === "requests"
                ? "border-b-2 border-blue-500 text-blue-700 bg-gray-50"
                : "text-gray-500 bg-white"
            }`}
            onClick={() => {
              setActiveTab("requests");
              setSelectedFriend(null); // Clear selection when switching tabs
            }}
          >
            Requests
          </button>
          <button
            className={`flex-1 py-2 text-center font-semibold ${
              activeTab === "blocked"
                ? "border-b-2 border-red-400 text-red-600 bg-gray-50"
                : "text-gray-500 bg-white"
            }`}
            onClick={() => {
              setActiveTab("blocked");
              setSelectedFriend(null); // Clear selection when switching tabs
            }}
          >
            Blocked
          </button>
        </div>
        <div className="relative z-50 p-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-800 leading-tight">Chats</h2>
            <p className="text-xs text-gray-500">{userData?.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                onClick={() => setIsAddOptionOpen((prev) => !prev)}
                className="p-2 rounded-full hover:bg-gray-100"
                aria-label="Open menu"
              >
                <FiMoreVertical className="text-gray-700" />
              </button>
              {isAddOptionOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg z-50 border pointer-events-auto">
                  <button
                    className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                    onClick={() => {
                      setShowAddFriendModal(true);
                      setIsAddOptionOpen(false);
                    }}
                  >
                    <FiPlus /> Add Friend
                  </button>
                  <button
                    className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                    onClick={() => {
                      setIsAddOptionOpen(false);
                      navigate("/profile");
                    }}
                  >
                    <FiUser /> Profile
                  </button>
                  <button
                    className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                    onClick={() => {
                      setIsAddOptionOpen(false);
                      const confirmed = window.confirm("Log out now?");
                      if (confirmed) {
                        setToken(null);
                        navigate("/login");
                      }
                    }}
                  >
                    <FiLogOut /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="p-3">
          <div className="relative">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search or start new chat"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-gray-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:bg-white"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {isLoadingFriends ? (
            <div className="p-4 text-center">
              <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-green-500 mb-2"></div>
              <p className="text-gray-500 text-sm">Loading friends...</p>
            </div>
          ) : activeTab === "friends" ? (
            filteredFriends.length === 0 ? (
              <div className="p-6 text-center text-gray-500">
                <div className="text-3xl mb-2">🔎</div>
                No friends found
              </div>
            ) : (
              filteredFriends.map((friend,index) => (
                <div
                  key={`${friend._id}-${friend.email}-${index}`}
                  className={`flex items-center px-4 py-3 cursor-pointer transition-all duration-200 border-l-4 ${
                    selectedFriend?._id === friend._id
                      ? "bg-green-50 border-l-green-500 shadow-sm scale-[1.02] animate-pulse-subtle"
                      : "border-l-transparent hover:bg-gray-50 hover:border-l-gray-300 hover:scale-[1.01]"
                  }`}
                  onClick={() => {
                    setSelectedFriend(friend);
                    resetUnreadCount(friend._id); // Reset unread count when chat is opened
                  }}
                >
                  <div className="relative">
                    <img
                      src={friend.avatar || import.meta.env.VITE_DEFAULT_PROFILE_PIC_URL} 
                      alt={friend.name}
                      className={`w-12 h-12 rounded-full object-cover transition-all duration-200 ${
                        selectedFriend?._id === friend._id
                          ? "ring-2 ring-green-400 ring-offset-2"
                          : ""
                      }`}
                    />
                  </div>
                  <div className="ml-3 flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3
                        className={`text-sm font-semibold truncate ${
                          selectedFriend?._id === friend._id
                            ? "text-green-700"
                            : "text-gray-900"
                        }`}
                      >
                        {friend.name || "Unknown"}
                      </h3>
                      <span className="text-[10px] text-gray-400 truncate">{friend.email}</span>
                    </div>
                    <p
                      className={`text-xs truncate mt-1 ${
                        selectedFriend?._id === friend._id
                          ? "text-green-600"
                          : "text-gray-500"
                      }`}
                    >
                      {friend.lastMessage 
                        ? (friend.lastMessage.content || 'Image')
                        : 'No messages yet'
                      }
                    </p>
                  </div>
                  <div className="flex flex-col items-end ml-2">
                    {friend.unreadCount > 0 && (
                      <span className="bg-red-500 text-white text-xs rounded-full px-2 py-1 mb-1 shadow">
                        {friend.unreadCount}
                      </span>
                    )}
                    <span className="text-xs text-gray-400">
                      {friend.lastMessage 
                        ? new Date(friend.lastMessage.timestamp).toLocaleTimeString([], {
                            hour: '2-digit', 
                            minute: '2-digit'
                          })
                        : ''
                      }
                    </span>
                  </div>
                  
                </div>
              ))
            )
          ) : activeTab === "blocked" ? (
            blockedFriends.length === 0 ? (
              <div className="p-6 text-center text-gray-500">
                <div className="text-3xl mb-2">🛡️</div>
                No blocked friends
              </div>
            ) : (
              blockedFriends.map((friend,index) => (
                <div
                  key={index}
                  className={`flex items-center px-4 py-3 cursor-pointer transition-all duration-200 border-l-4 ${
                    selectedFriend?._id === friend._id
                      ? "bg-red-100 border-l-red-500 shadow-sm scale-[1.02] animate-pulse-subtle"
                      : "border-l-red-400 bg-red-50 hover:bg-red-100 hover:border-l-red-500 hover:scale-[1.01]"
                  }`}
                  onClick={() => {
                    setSelectedFriend(friend);
                    resetUnreadCount(friend._id); // Reset unread count when chat is opened
                  }}
                >
                  <div className="relative">
                    <img
                      src={friend.avatar || import.meta.env.VITE_DEFAULT_PROFILE_PIC_URL}
                      alt={friend.name}
                      className={`w-12 h-12 rounded-full object-cover transition-all duration-200 ${
                        selectedFriend?._id === friend._id
                          ? "ring-2 ring-red-500 ring-offset-2"
                          : "ring-2 ring-red-400 ring-offset-2"
                      }`}
                    />
                  </div>
                  <div className="ml-3 flex-1 min-w-0">
                    <h3 className="text-sm font-semibold truncate text-red-700">
                      {friend.name}
                      <span className="ml-2 text-[10px] text-red-500">{friend.email}</span>
                    </h3>
                    <p className="text-xs truncate mt-1 text-red-500">Blocked</p>
                  </div>
                </div>
              ))
            )
          ) : activeTab === "requests" ? (
            <div>
              {/* Header with refresh button */}
              <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-800">Friend Requests</h2>
                <button
                  onClick={fetchRequests}
                  disabled={isLoadingRequests}
                  className="inline-flex items-center gap-2 px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
                >
                  <FiRefreshCw className={isLoadingRequests ? "animate-spin" : ""} /> Refresh
                </button>
              </div>
              
              {/* Pending Requests Section */}
              <div className="border-b border-gray-200 pb-2">
                <h3 className="px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-50">
                  Pending Requests ({requestsData?.pendingRequests?.length || 0})
                </h3>
                {isLoadingRequests ? (
                  <div className="flex items-center justify-center p-4">
                    <div className="text-gray-500">Loading requests...</div>
                  </div>
                ) : !requestsData?.pendingRequests || requestsData.pendingRequests.length === 0 ? (
                  <div className="p-6 text-center text-gray-500">
                    <div className="text-3xl mb-2">📭</div>
                    No pending requests
                  </div>
                ) : (
                  requestsData.pendingRequests.map((request) => (
                      <div
                        key={request._id}
                        className="flex items-center px-4 py-3 border-l-4 border-l-blue-400 bg-blue-50 hover:bg-blue-100"
                      >
                        <div className="relative">
                          <img
                            src={request.avatar || import.meta.env.VITE_DEFAULT_PROFILE_PIC_URL}
                            alt={request.name}
                            className="w-12 h-12 rounded-full object-cover"
                          />
                        </div>
                        <div className="ml-3 flex-1 min-w-0">
                          <h3 className="text-sm font-semibold truncate text-blue-700">
                            {request.name}
                          </h3>
                          <p className="text-xs truncate mt-1 text-blue-600">
                            {request.email}
                          </p>
                          <p className="text-xs text-blue-500 mt-1">
                            Wants to be your friend
                          </p>
                        </div>
                        <div className="flex gap-2 ml-2">
                          <button
                            onClick={() => FriendRequestResponseCall(request._id, 'accept')}
                            className="w-8 h-8 bg-green-500 text-white rounded-full hover:bg-green-600 transition-colors flex items-center justify-center"
                            title="Accept Request"
                          >
                            <FiCheck />
                          </button>
                          <button
                            onClick={() => FriendRequestResponseCall(request._id, 'reject')}
                            className="w-8 h-8 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors flex items-center justify-center"
                            title="Reject Request"
                          >
                            <FiX />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Sent Requests Section */}
                <div>
                  <h3 className="px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-50">
                    Sent Requests ({requestsData?.sentRequests?.length || 0})
                  </h3>
                  {!requestsData?.sentRequests || requestsData.sentRequests.length === 0 ? (
                    <div className="p-6 text-center text-gray-500">
                      <div className="text-3xl mb-2">📤</div>
                      No sent requests
                    </div>
                  ) : (
                    requestsData.sentRequests.map((request) => (
                      <div
                        key={request._id}
                        className="flex items-center px-4 py-3 border-l-4 border-l-yellow-400 bg-yellow-50"
                      >
                        <div className="relative">
                          <img
                            src={request.avatar || import.meta.env.VITE_DEFAULT_PROFILE_PIC_URL}
                            alt={request.name}
                            className="w-12 h-12 rounded-full object-cover"
                          />
                        </div>
                        <div className="ml-3 flex-1 min-w-0">
                          <h3 className="text-sm font-semibold truncate text-yellow-700">
                            {request.name}
                          </h3>
                          <p className="text-xs truncate mt-1 text-yellow-600">
                            {request.email}
                          </p>
                          <p className="text-xs text-yellow-500 mt-1">
                            Request sent - waiting for response
                          </p>
                        </div>
                        <div className="ml-2">
                          <span className="px-2 py-1 bg-yellow-200 text-yellow-800 text-xs rounded">
                            Pending
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : null}
        </div>
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col h-full">
        {selectedFriend ? (
          <div className="flex-1 flex flex-col h-full">
            {/* Chat Header */}
            <div className="relative z-50 bg-white/80 backdrop-blur border-b border-gray-200 px-4 py-3 flex items-center justify-between shadow-sm">
              <div className="flex items-center">
                <div className="relative">
                  <img
                    src={selectedFriend.avatar || import.meta.env.VITE_DEFAULT_PROFILE_PIC_URL}
                    alt={selectedFriend.name}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                  {OnlineStatus && (
                    <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-400 rounded-full border-2 border-white"></div>
                  )}
                </div>
                <div className="ml-3">
                  <h3 className="text-lg font-medium text-gray-900">
                    {selectedFriend.name}
                  </h3>
                  <p className="text-sm text-gray-500">
                    <span>
                      {userData.blockedUsers?.includes(selectedFriend._id) ? (
                        <span className="text-red-500 font-semibold">
                          Blocked User
                        </span>
                      ) : OnlineStatus ? (
                        "Online"
                      ) : (
                        lastSeen ? `Last seen ${new Date(lastSeen).toLocaleString()}` : ""
                      )}
                    </span>
                  </p>
                </div>
              </div>

              <div className="relative">
                <button
                  onClick={toggleFriendMenu}
                  className="p-2 rounded-full hover:bg-gray-100"
                >
                  <FiMoreVertical />
                </button>

                {isFriendMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg z-50 border pointer-events-auto">
                    <button
                      className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                      onClick={() => {
                        // Add clear chat functionality
                        setIsFriendMenuOpen(false);
                        clearChat();
                      }}
                    >
                      <FiTrash2 /> Clear Chat
                    </button>
                    <button
                      className="flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-gray-100 w-full text-left"
                      onClick={() => {
                        handleDeleteFriend(selectedFriend._id);
                        setIsFriendMenuOpen(false);
                        updateChanges(selectedFriend._id, "deleted");
                      }}
                    >
                      <FiTrash2 /> Delete Friend
                    </button>

                    {activeTab === "friends" ? (
                      <button
                        className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                        onClick={() => {
                          handleBlockUser(selectedFriend._id);
                          setIsFriendMenuOpen(false);
                          setSelectedFriend(null);
                        }}
                      >
                        <FiSlash /> Block User
                      </button>
                    ) : (
                      <button
                        className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                        onClick={() => {
                          handleUnblockUser(selectedFriend._id);
                          setIsFriendMenuOpen(false);
                          setSelectedFriend(null);
                        }}
                      >
                        <FiSlash /> Unblock User
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Show Chat only if user is not blocked */}
            {userData.blockedUsers?.includes(selectedFriend._id) ? (
              <div className="flex-1 flex items-center justify-center bg-gray-50">
                <div className="text-center">
                  <div className="text-6xl mb-4">🚫</div>
                  <h2 className="text-xl font-medium text-gray-900 mb-2">
                    User is Blocked
                  </h2>
                  <p className="text-gray-500 mb-4">
                    You cannot send messages to this user because they are
                    blocked.
                  </p>
                  <button
                    onClick={() => {
                      handleUnblockUser(selectedFriend._id);
                      setSelectedFriend(null);
                    }}
                    className="bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600"
                  >
                    Unblock User
                  </button>
                </div>
              </div>
            ) : (
              <Chat
                friendId={selectedFriend._id}
                userId={userData?._id} // Pass userId to Chat component
              />
            )}
          </div>
        ) : (
          /* Welcome Screen */
          <div className="flex-1 flex items-center justify-center bg-white/70 backdrop-blur">
            <div className="text-center">
              <div className="text-5xl mb-4">💬</div>
              <h2 className="text-2xl font-semibold text-gray-900 mb-2">Welcome to Chat App</h2>
              <p className="text-gray-500 mb-4">Select a friend from the sidebar to start chatting</p>
              <button
                onClick={() => setShowAddFriendModal(true)}
                className="inline-flex items-center gap-2 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600"
              >
                <FiPlus /> Add Friend
              </button>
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
      {/* Click outside overlays to close open menus */}
      {isAddOptionOpen && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setIsAddOptionOpen(false)}
        />
      )}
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
