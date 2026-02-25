import { useContext } from "react";
import { UserContext } from "../contexts/UserContext";

const FriendList = () => {
  const { friendData } = useContext(UserContext);

  return (
    <aside className="w-80 h-screen border-r border-gray-300 flex flex-col bg-white">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Messages</h2>
        <div className="flex gap-2">
          <button className="p-2 rounded-full hover:bg-gray-100 transition text-gray-600" title="New chat">
            <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
              <path d="M11 19a8 8 0 100-16 8 8 0 000 16zm3-8a1 1 0 11-2 0 1 1 0 012 0z"/>
            </svg>
          </button>
        </div>
      </div>

      {/* Search bar */}
      <div className="p-3 border-b border-gray-200">
        <div className="relative">
          <svg className="absolute left-3 top-3 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search chats..."
            className="w-full pl-10 pr-4 py-2 rounded-full bg-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500 focus:bg-white transition"
          />
        </div>
      </div>

      {/* Friend list */}
      <ul className="flex-1 overflow-y-auto divide-y divide-gray-100">
        {friendData.length === 0 && (
          <li className="p-8 text-center text-gray-500">
            <p className="text-lg mb-2">No chats yet</p>
            <p className="text-sm">Add a friend to start messaging</p>
          </li>
        )}

        {friendData.map((friend) => (
          <li
            key={friend._id}
            className="flex items-center px-3 py-2 cursor-pointer hover:bg-gray-50 transition-colors active:bg-gray-100"
          >
            {/* Avatar with online indicator */}
            <div className="relative flex-shrink-0">
              <img
                src={
                  friend.profilePicture ||
                  "https://static.vecteezy.com/system/resources/previews/005/544/718/non_2x/profile-icon-design-free-vector.jpg"
                }
                alt={friend.name}
                className="w-12 h-12 rounded-full object-cover"
              />
              {friend.isOnline && (
                <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full border-2 border-white"></div>
              )}
            </div>

            {/* Chat info */}
            <div className="ml-3 flex-1 min-w-0">
              <div className="flex justify-between items-baseline gap-2">
                <h3 className="text-sm font-medium text-gray-900 truncate">{friend.name}</h3>
                <span className="text-xs text-gray-500 flex-shrink-0">
                  {friend.lastMessage?.timestamp
                    ? new Date(friend.lastMessage.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : ""}
                </span>
              </div>
              <p className="text-xs text-gray-600 truncate mt-1">
                {friend.lastMessage?.content || "No messages yet"}
              </p>
              {friend.unreadCount > 0 && (
                <div className="inline-block mt-1 px-2 py-0.5 bg-green-500 text-white text-xs font-semibold rounded-full">
                  {friend.unreadCount}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </aside>
  );
};

export default FriendList;
