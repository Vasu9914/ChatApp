import { useContext, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { FiMoreVertical ,FiSearch ,FiPlus, FiUser, FiLogOut} from "react-icons/fi";
import API from "../api/index.js";
import AddFriendModal from "../components/AddFriendModal.jsx";
import BlockedUsers from "../components/BlockedUsers.jsx";
import Chat from "../components/Chat.jsx";
import FriendRequests from "../components/FriendRequests.jsx";
import { GlobalContext } from "../contexts/GlobalContext.jsx";
import { UserContext } from "../contexts/UserContext.jsx";
import socket from "../services/socket.js";
import { SOCKET_EVENTS } from "../utils/constants.js";
const Dashboard = () => {
  const { friendData, userData, isLoadingFriends, isDataLoading, setUserData, resetUnreadCount,setFriendData } =
    useContext(UserContext);
  const { setToken } = useContext(GlobalContext);

  const { navigate } = useContext(GlobalContext);

  const [selectedFriend, setSelectedFriend] = useState(null);
  const [showAddFriendModal, setShowAddFriendModal] = useState(false);
  const [isFriendMenuOpen, setIsFriendMenuOpen] = useState(false);
  const [isAddOptionOpen, setIsAddOptionOpen] = useState(false);
  const [OnlineStatus, setOnlineStatus] = useState(false);
  const [lastSeen, setLastSeen] = useState(null);
  const [allFriendData, setAllFriendData] = useState(friendData);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState(() => {
    return sessionStorage.getItem("dashboardActiveTab") || "friends";
  });
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [deletingFriendId, setDeletingFriendId] = useState(null);

  useEffect(() => {
    sessionStorage.setItem("dashboardActiveTab", activeTab);
  }, [activeTab]);

  const handleLogout = () => {
    setShowLogoutConfirm(true);
  };

  const confirmLogout = () => {
    if (userData?._id) {
      socket.emit(SOCKET_EVENTS.LEAVE_ROOM, userData._id);
      socket.disconnect();
    }

    setShowLogoutConfirm(false);
    setToken(null);
    navigate("/login");
  };

   const markAsRead = async (friendId) => {
    try {
      const response = await API.message.markAsRead(friendId);
      console.log("Mark as read response:", response);
    } catch (error) {
      console.error("Error marking messages as read:", error);
    }
  };

  const toggleFriendMenu = () => {
    setIsFriendMenuOpen((prev) => !prev);
  };

  const handleDeleteFriend = async (friendId) => {
    if (!friendId || deletingFriendId === friendId) return;

    const matchesFriendId = (value) => {
      if (!value) return false;
      if (typeof value === "string") return value === friendId;
      return value._id === friendId;
    };

    const previousFriendData = friendData;
    const previousUserFriends = userData?.friends || [];

    try {
      setDeletingFriendId(friendId);

      // Optimistic update to keep UI responsive.
      setFriendData((prev) => prev.filter((friend) => friend?._id !== friendId));
      setUserData((prev) => ({
        ...prev,
        friends: (prev?.friends || []).filter((friend) => !matchesFriendId(friend)),
      }));

      const response = await API.friend.deleteFriend(friendId);

      if (!response?.success) {
        throw new Error(response?.message || "Failed to delete friend");
      }

      console.log("Delete friend response:", response);
      if (response.user) {
        setUserData(response.user);
      }

      setSelectedFriend(null);
      toast.success("Friend deleted successfully!");
    } catch (error) {
      // Rollback optimistic update when API call fails.
      setFriendData(previousFriendData);
      setUserData((prev) => ({
        ...prev,
        friends: previousUserFriends,
      }));

      console.error("Error deleting friend:", error);
    } finally {
      setDeletingFriendId(null);
    }
  };

  useEffect(() => {
    if (selectedFriend) {
      markAsRead(selectedFriend._id);
      setIsFriendMenuOpen(false);
      fetchOnlineStatus(selectedFriend._id);
    }
  }, [selectedFriend?._id]);

  // Listen for real-time status changes
  useEffect(() => {
    socket.on(SOCKET_EVENTS.STATUS_CHANGED, (statusUpdate) => {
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
      socket.off(SOCKET_EVENTS.STATUS_CHANGED);
    };
  }, [selectedFriend]);

  const handleBlockUser = async (friendId) => {
    try {
      const response = await API.friend.blockFriend(friendId);
      console.log("Block user response:", response);
      setUserData((prev) => ({
        ...prev,
        blockedUsers: [...prev.blockedUsers, friendId],
      }));
      setSelectedFriend(null);
      
    } catch (error) {
      console.error("Error blocking user:", error);
      
    }
  };

  const fetchOnlineStatus = async (friendId) => {
    try {
      const response = await API.friend.getOnlineStatus(friendId);
      console.log("Fetched online status:", response);
      setOnlineStatus(response.isOnline);
      setLastSeen(response.lastSeen);
      
      // Update selectedFriend with online status
      setSelectedFriend((prev) => ({
        ...prev,
        isOnline: response.isOnline,
        lastSeen: response.lastSeen,
      }));
    } catch (error) {
      console.error("Error fetching online status:", error);
    }
  };

  if (isDataLoading && !userData) {
    return (
      <div className="flex h-[100dvh] bg-gradient-to-br from-gray-50 to-gray-200">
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

  if (!userData) {
    return (
      <div className="flex h-[100dvh] bg-gradient-to-br from-gray-50 to-gray-200">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-xl font-semibold text-gray-700 mb-2">Unable to load chat</h2>
            <p className="text-gray-500">Please login again to continue.</p>
            <button
              onClick={() => {
                setToken(null);
                navigate("/login");
              }}
              className="mt-4 inline-flex items-center gap-2 bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600"
            >
              Go to Login
            </button>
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



  return (
    <div className="flex h-[100dvh] overflow-hidden bg-gradient-to-br from-gray-50 to-gray-200" onClick={() => isAddOptionOpen && setIsAddOptionOpen(false)}>
      {/* Sidebar - Friends List */}
      <div className={`bg-white/90 backdrop-blur border-r border-gray-200 flex-col min-h-0 shadow-sm ${selectedFriend ? 'hidden md:flex md:w-80' : 'flex w-full md:w-80'}`}>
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
        <div className="p-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-800 leading-tight">Chats</h2>
            <p className="text-xs text-gray-500">{userData?.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative z-50" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => setIsAddOptionOpen((prev) => !prev)}
                className="p-2 rounded-full hover:bg-gray-100"
                aria-label="Open menu"
              >
                <FiMoreVertical className="text-gray-700" />
              </button>
              {isAddOptionOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg z-50 pointer-events-auto border border-gray-200">
                  <button
                    className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-200 w-full text-left"
                    onClick={() => {
                      setShowAddFriendModal(true);
                      setIsAddOptionOpen(false);
                    }}
                  >
                    <FiPlus /> Add Friend
                  </button>
                  <button
                    className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-200 w-full text-left"
                    onClick={() => {
                      setIsAddOptionOpen(false);
                      navigate("/profile");
                    }}
                  >
                    <FiUser /> Profile
                  </button>
                  <button
                    className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-200 w-full text-left"
                    onClick={() => {
                      setIsAddOptionOpen(false);
                      handleLogout();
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
          {isLoadingFriends && (
            <p className="mt-2 text-xs text-gray-500">Syncing chats...</p>
          )}
        </div>

        <div className="flex-1 overflow-y-auto">
          {activeTab === "friends" ? (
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
                    resetUnreadCount(friend._id, 0); // Reset unread count when chat is opened
                  }}
                >
                  <div className="relative">
                    {friend.avatar ? (
                      <img
                        src={friend.avatar}
                        alt={friend.name}
                        className={`w-12 h-12 rounded-full object-cover transition-all duration-200 ${
                          selectedFriend?._id === friend._id
                            ? "ring-2 ring-green-400 ring-offset-2"
                            : ""
                        }`}
                      />
                    ) : (
                      <div className={`w-12 h-12 rounded-full bg-blue-500 text-white flex items-center justify-center font-semibold text-lg transition-all duration-200 ${
                        selectedFriend?._id === friend._id
                          ? "ring-2 ring-green-400 ring-offset-2"
                          : ""
                      }`}>
                        {friend.name?.charAt(0).toUpperCase()}
                      </div>
                    )}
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
                        ? (friend.lastMessage.content || 'No messages yet')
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
            <BlockedUsers />
          ) : activeTab === "requests" ? (
            <FriendRequests />
          ) : null}
        </div>

        <div className="p-3 border-t border-gray-200 bg-white">
          <button
            className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600"
            onClick={handleLogout}
          >
            <FiLogOut /> Logout
          </button>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className={`flex-1 flex-col min-h-0 h-full w-full ${!selectedFriend ? 'hidden md:flex' : 'flex'}`}>
        {selectedFriend ? (
          <div className="flex-1 flex flex-col min-h-0 h-full">
            
            {userData.blockedUsers?.includes(selectedFriend._id) ? (
              <div className="flex-1 flex items-center justify-center bg-gray-50">
                <div className="text-center">
                  <div className="text-6xl mb-4"></div>
                  <h2 className="text-xl font-medium text-gray-900 mb-2">
                    User is Blocked
                  </h2>
                  <p className="text-gray-500 mb-4">
                    You cannot send messages to this user because they are blocked.
                  </p>
                  <p className="text-sm text-gray-400">
                    Unblock from the Blocked Users tab
                  </p>
                </div>
              </div>
            ) : (
              <Chat
                friendId={selectedFriend._id}
                userId={userData?._id}
                friendData={selectedFriend}
                onBlockUser={() => setSelectedFriend(null)}
                onBack={() => setSelectedFriend(null)}
              />
            )}
          </div>
        ) : (
          /* Welcome Screen */
          <div className="flex-1 flex items-center justify-center bg-white/70 backdrop-blur">
            <div className="text-center">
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

      {showLogoutConfirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl">
            <h3 className="text-lg font-semibold text-gray-900">Confirm Logout</h3>
            <p className="mt-2 text-sm text-gray-600">Are you sure you want to log out?</p>
            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100"
                onClick={() => setShowLogoutConfirm(false)}
              >
                Cancel
              </button>
              <button
                className="px-4 py-2 rounded-lg bg-red-500 text-white hover:bg-red-600"
                onClick={confirmLogout}
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Click outside to close friend menu */}
      {/* Click outside overlays to close open menus */}
    </div>
  );
};

export default Dashboard;
