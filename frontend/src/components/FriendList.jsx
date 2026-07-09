import { useContext, useState ,useEffect} from "react";
import { UserContext } from "../contexts/UserContext";
import { GlobalContext } from "../contexts/GlobalContext";
import { FiUserPlus } from "react-icons/fi";
import AddFriendModal from "./AddFriendModal";
import {useRef} from "react";

import API from "../api/index.js";
import { AddFriend } from "../../../backend/controllers/friendController.js";

const defaultAvatar =
  "https://static.vecteezy.com/system/resources/previews/005/544/718/non_2x/profile-icon-design-free-vector.jpg";

const FriendList = () => {
  const { userData, setUserData, friendData, setFriendData} = useContext(UserContext);
  const { navigate } = useContext(GlobalContext);

  const [menuOpenId, setMenuOpenId] = useState(null);
  const [addFriendModel, setAddFriendModel] = useState(false);
  const menuRef = useRef(null);

  const openChat = (friend) => {
    console.log("Opening chat with friend:", friend);
    navigate(`/chat/${friend._id}`, { state: { friend } });
  };
  
  
  const handleBlockUser = async (friendId) => {
    try {
      const res=await API.friend.blockFriend(friendId);      
      setUserData(res.user);
      setFriendData(res.user.friends || []);
      setMenuOpenId(null);
    } catch (err) {
      console.error("Block failed:", err);
    }
  };
  const handleDeleteFriend = async (friendId) => {
    try {
      const res=await API.friend.deleteFriend(friendId);
      console.log("Delete friend response:", res);
      setUserData(res.user);
      setFriendData(res.user.friends || []);
      setMenuOpenId(null);
      navigate("/"); // Navigate back to the main dashboard after deletion
    } catch (err) {
      console.error("Delete friend failed:", err);
    }
  };
useEffect(() => {
  const handleClickOutside = (event) => {
    if (menuRef.current && !menuRef.current.contains(event.target)) {
      setMenuOpenId(null);
    }
  };

  document.addEventListener("mousedown", handleClickOutside);

  return () => {
    document.removeEventListener("mousedown", handleClickOutside);
  };
}, []);
  return (
    <aside className="w-80 h-screen border-r border-gray-300 flex flex-col bg-white">
      
      {/* Header */}
      <div className="p-4 border-b border-gray-200 flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Messages</h2>
        <button
          onClick={() => setAddFriendModel(true)}
          className="text-blue-500 hover:text-blue-700"
        >
          <FiUserPlus size={24} />
        </button>      
      </div>
      {addFriendModel && (
        <AddFriendModal
          isOpen={addFriendModel}
          onClose={() => setAddFriendModel(false)}
        />
      )}

      {/* Search */}
      <div className="p-3 border-b border-gray-200">
        <input
          type="text"
          placeholder="Search chats..."
          className="w-full px-4 py-2 rounded-full bg-gray-100 focus:outline-none"
        />
      </div>

      {/* Friend List */}
      <ul className="flex-1 overflow-y-auto divide-y">

        {(!friendData || friendData.length === 0) && (
          <li className="p-8 text-center text-gray-500">
            No chats yet
          </li>
        )}

        {friendData?.map((friend) => (
          <li
            key={friend?._id}
            className="flex items-center justify-between px-3 py-2 hover:bg-gray-50"
          >
            {/* LEFT → Click to open chat */}
            <div
              onClick={() => openChat(friend)}
              className="flex items-center gap-3 cursor-pointer flex-1"
            >
              <img
                src={friend?.avatar || defaultAvatar}
                onError={(e) => (e.target.src = defaultAvatar)}
                className="w-12 h-12 rounded-full object-cover"
              />

              <div className="flex flex-col">
                <span className="font-medium">{friend?.name||"unknown"}</span>
                <span className="text-sm text-gray-500 truncate">
                  {friend?.email}
                </span>
              </div>
            </div>

            {/* RIGHT → Menu */}
            <div className="relative" ref={menuRef}>
              <button
                onClick={() =>
                  setMenuOpenId(
                    menuOpenId === friend._id ? null : friend._id
                  )
                }
                className="px-2 text-gray-600"
              >
                ⋮
              </button>

              {menuOpenId === friend._id && (
                <div className="absolute right-0 mt-2 w-32 bg-white border rounded shadow z-10">
                  <button
                    onClick={() => handleBlockUser(friend._id)}
                    className="block w-full text-left px-3 py-2 hover:bg-gray-100 text-red-500"
                  >
                    Block
                  </button>
                  <button
                    onClick={() => handleDeleteFriend(friend._id)}
                    className="block w-full text-left px-3 py-2 hover:bg-gray-100 text-red-500"
                  >
                    Delete
                  </button>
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