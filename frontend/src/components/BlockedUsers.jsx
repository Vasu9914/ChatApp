import { useContext } from "react";
import { UserContext } from "../contexts/UserContext.jsx";
import API from "../api/index.js";

const BlockedUsers = () => {
  const { userData, setUserData, friendData, setFriendData } = useContext(UserContext);
    // console.log("User Data in BlockedUsers:", userData);
    // console.log("Blocked Users Data:", userData?.blockedUsers);
  const blockedFriends = userData?.blockedUsers || [];

  const handleUnblockUser = async (friendId) => {
    try {
      const response = await API.friend.unblockFriend(friendId);
      console.log("Unblock user response:", response);
      
      if (response.success && response.user) {
        // Update userData with the complete user object from backend
        setUserData(response.user);
        // Update friendData with the new friends list
        setFriendData(response.user.friends || []);
      }
    } catch (error) {
      console.error("Error unblocking user:", error);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white">
      {/* Header */}
      <div className="px-4 py-2 bg-gray-50 border-b border-gray-200 sticky top-0">
        <h2 className="text-lg font-semibold text-gray-800">
          Blocked Users ({blockedFriends.length})
        </h2>
      </div>

      {/* Blocked Users List */}
      {blockedFriends.length === 0 ? (
        <div className="p-8 text-center">
          <div className="text-4xl mb-3">
            
          </div>
          <p className="text-gray-500">No blocked users</p>
        </div>
      ) : (
        <div className="divide-y divide-gray-200">
          {blockedFriends.map((friend, index) => (
            <div
              key={`${friend._id}-${index}`}
              className="flex items-center px-4 py-3 border-l-4 border-l-red-400 bg-red-50 hover:bg-red-100 transition-colors"
            >
              <div className="relative">
                <div className="w-12 h-12 rounded-full bg-blue-500 flex items-center justify-center text-white font-bold text-lg ring-2 ring-red-400">
                  {friend.avatar ? (
                    <img
                      src={friend.avatar}
                      alt={friend.name}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    friend.name?.charAt(0).toUpperCase()
                  )}
                </div>
              </div>
              <div className="ml-3 flex-1 min-w-0">
                <h3 className="text-sm font-semibold truncate text-red-700">
                  {friend.name}
                </h3>
                <p className="text-xs truncate mt-1 text-red-600">
                  {friend.email}
                </p>
                <p className="text-xs text-red-500 mt-1 font-medium">
                  Blocked
                </p>
              </div>
              <div className="ml-2 flex gap-2">
                <button
                  onClick={() => handleUnblockUser(friend._id)}
                  className="px-3 py-1 bg-green-500 text-white text-sm rounded hover:bg-green-600 transition-colors"
                >
                  Unblock
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default BlockedUsers;
