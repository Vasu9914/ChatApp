import React, { useContext, useState } from "react";
import { UserContext } from "../contexts/UserContext.jsx";
import API from "../api/index.js";

const defaultAvatar =
  "https://static.vecteezy.com/system/resources/previews/005/544/718/non_2x/profile-icon-design-free-vector.jpg";

const getInitials = (name = "") =>
  name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);

const Avatar = ({ src, name }) => {
  const [imgError, setImgError] = useState(false);
  if (src && !imgError) {
    return (
      <img
        src={src}
        onError={() => setImgError(true)}
        className="w-11 h-11 rounded-full object-cover flex-shrink-0"
        alt={name}
      />
    );
  }
  return (
    <div className="w-11 h-11 rounded-full bg-green-100 flex items-center justify-center text-green-800 font-semibold text-sm flex-shrink-0">
      {getInitials(name)}
    </div>
  );
};

const Requests = () => {
  const { userData, setUserData, setFriendData } = useContext(UserContext);
  const [activeTab, setActiveTab] = useState("pending");
  const [loadingId, setLoadingId] = useState(null);

  const pending = userData?.pendingRequests || [];
  const sent = userData?.sentRequests || [];

  const handleAccept = async (id) => {
    setLoadingId(id);
    try {
      const res = await API.friend.FriendRequestResponse(id, "accept");
      if (res.success) {
        setUserData((prev) => ({
          ...prev,
          pendingRequests: prev.pendingRequests.filter((u) => u._id !== id),
        }));
        setFriendData((prev) => [...prev, res.friend]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingId(null);
    }
  };

  const handleReject = async (id) => {
    setLoadingId(id);
    try {
      await API.friend.FriendRequestResponse(id, "reject");
      setUserData((prev) => ({
        ...prev,
        pendingRequests: prev.pendingRequests.filter((u) => u._id !== id),
      }));
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingId(null);
    }
  };

  const handleCancel = async (id) => {
    setLoadingId(id);
    try {
      const res = await API.friend.cancelRequest(id);
      if (res.success) {
        setUserData((prev) => ({
          ...prev,
          sentRequests: prev.sentRequests.filter((u) => u._id !== id),
        }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="flex flex-col h-full">

      {/* Sub-tabs */}
      <div className="flex border-b border-gray-100 bg-white sticky top-0 z-10">
        <button
          onClick={() => setActiveTab("pending")}
          className={`flex-1 py-2.5 text-sm font-medium flex items-center justify-center gap-1.5 transition-colors border-b-2
            ${activeTab === "pending"
              ? "text-green-600 border-green-500"
              : "text-gray-400 border-transparent hover:text-gray-600"
            }`}
        >
          Received
          {pending.length > 0 && (
            <span className="bg-green-500 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-full leading-none">
              {pending.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveTab("sent")}
          className={`flex-1 py-2.5 text-sm font-medium flex items-center justify-center gap-1.5 transition-colors border-b-2
            ${activeTab === "sent"
              ? "text-green-600 border-green-500"
              : "text-gray-400 border-transparent hover:text-gray-600"
            }`}
        >
          Sent
          {sent.length > 0 && (
            <span className="bg-gray-300 text-gray-600 text-[10px] font-semibold px-1.5 py-0.5 rounded-full leading-none">
              {sent.length}
            </span>
          )}
        </button>
      </div>

      {/* Scrollable list */}
      <div className="flex-1 overflow-y-auto">

        {/* ── Pending / Received ── */}
        {activeTab === "pending" && (
          <div className="p-3 flex flex-col gap-2">
            {pending.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
                <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-7 h-7 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                  </svg>
                </div>
                <p className="text-sm text-gray-400">No pending requests</p>
              </div>
            ) : (
              pending.map((user,index) => (
                <div
                  key={index}
                  className="flex items-center gap-3 p-3 bg-white rounded-xl border border-gray-100 hover:border-gray-200 transition"
                >
                  <Avatar src={user.avatar} name={user.name} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{user.name}</p>
                    <p className="text-xs text-gray-400 truncate">{user.email}</p>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleAccept(user._id)}
                      disabled={loadingId === user._id}
                      className="flex items-center gap-1 bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white text-xs font-medium px-3 py-1.5 rounded-full transition active:scale-95"
                    >
                      {loadingId === user._id ? (
                        <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                      Accept
                    </button>
                    <button
                      onClick={() => handleReject(user._id)}
                      disabled={loadingId === user._id}
                      className="flex items-center gap-1 border border-red-200 hover:bg-red-50 disabled:opacity-50 text-red-500 text-xs font-medium px-3 py-1.5 rounded-full transition active:scale-95"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ── Sent ── */}
        {activeTab === "sent" && (
          <div className="p-3 flex flex-col gap-2">
            {sent.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
                <div className="w-14 h-14 rounded-full bg-gray-100 flex items-center justify-center">
                  <svg xmlns="http://www.w3.org/2000/svg" className="w-7 h-7 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                </div>
                <p className="text-sm text-gray-400">No sent requests</p>
              </div>
            ) : (
              sent.map((user) => (
                <div
                  key={user._id}
                  className="flex items-center gap-3 p-3 bg-white rounded-xl border border-gray-100 hover:border-gray-200 transition"
                >
                  <Avatar src={user.avatar} name={user.name} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{user.name}</p>
                    <p className="text-xs text-gray-400 truncate">{user.email}</p>
                  </div>
                  <button
                    onClick={() => handleCancel(user._id)}
                    disabled={loadingId === user._id}
                    className="flex items-center gap-1 bg-gray-900 hover:bg-gray-800 disabled:opacity-50 text-white text-xs font-medium px-3 py-1.5 rounded-full transition active:scale-95"
                  >
                    {loadingId === user._id ? (
                      <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    )}
                    Cancel
                  </button>
                </div>
              ))
            )}
          </div>
        )}

      </div>
    </div>
  );
};

export default Requests;