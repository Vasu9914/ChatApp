import React, { useEffect, useRef, useState } from "react";
import { useParams, useLocation } from "react-router-dom";
import { getMessages } from "../api/messagesApi.js";
import socket from "../services/socket.js";
import API from "../api/index.js";
import { useContext } from "react";
import { UserContext } from "../contexts/UserContext.jsx";
import { GlobalContext } from "../contexts/GlobalContext.jsx";

const getInitials = (name = "") =>
  name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);

const formatTime = (dateStr) => {
  const d = new Date(dateStr || Date.now());
  let h = d.getHours(), m = d.getMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${ampm}`;
};

const formatDateTime = (dateStr) => {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  let h = d.getHours(), m = d.getMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  const date = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  return `${date}, ${h}:${String(m).padStart(2, "0")} ${ampm}`;
};

const Chat = () => {
  const { userData } = useContext(UserContext);
  const { navigate } = useContext(GlobalContext);
  const { friendId } = useParams();
  const location = useLocation();
  const friend = location.state?.friend;

  const [isOnline, setIsOnline] = useState(false);
  const [lastSeen, setLastSeen] = useState(null);
  const [friendData, setFriendData] = useState(friend || null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState("");
  const [hasMore, setHasMore] = useState(true);
  const [page, setPage] = useState(0);

  // ── Edit state ──
  const [editingId, setEditingId] = useState(null);
  const [editInput, setEditInput] = useState("");

  // ── Info tooltip state ──
  const [infoMsgId, setInfoMsgId] = useState(null);
  // Tracks the message whose delete menu is currently open.
  const [deleteMenuMsgId, setDeleteMenuMsgId] = useState(null);

  const messagesEndRef = useRef(null);
  const editInputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
  if (page === 0) scrollToBottom();
}, [messages]);
const handleScroll = async (e) => {
  const container = e.target;
  if (container.scrollTop === 0 && hasMore) {
    const prevHeight = container.scrollHeight;
    const nextPage = page + 1;
    setPage(nextPage);
    await fetchMessages(nextPage);
    // after messages prepended and DOM updated:
    requestAnimationFrame(() => {
      container.scrollTop = container.scrollHeight - prevHeight;
    });
  }
};

  useEffect(() => {
    if (location.state?.friend) {
      setFriendData(location.state.friend);
    }
  }, [location.state]);

  const fetchMessages = async (pageNum = 0) => {
    try {
      const res = await getMessages(friendId, pageNum);
      if (res.success) {
        if (pageNum === 0) {
          setMessages(res.messages);
        } else {
          setMessages((prev) => [...res.messages, ...prev]);
        }
        if (res.messages.length === 0) {
          setHasMore(false);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (!friendId) return;
    fetchMessages(0);
  }, [friendId]);

  

  const markMessagesAsRead = async () => {
    try {
      const res = await API.message.markAsRead(friendId);
      if (res.success) {
        console.log("Messages marked as read");
      }
    } catch (error) {
      console.error("Mark as read failed:", error);
    }
  };

  useEffect(() => {
    if (!friendId) return;
    markMessagesAsRead();
  }, [friendId]);

  // ── Send message ──
  const handleSendMessage = async () => {
    if (!input.trim()) return;
    try {
      const res = await API.message.sendMessage({ receiverId: friendId, content: input });
      if (res.success) {
        setInput("");
        setMessages((prev) => [...prev, res.message]);
      }
    } catch (error) {
      console.error("Send message failed:", error);
    }
  };

  // ── Edit message ──
  const startEdit = (msg) => {
    setEditingId(msg._id);
    setEditInput(msg.content);
    setInfoMsgId(null);
    setDeleteMenuMsgId(null);
    setTimeout(() => editInputRef.current?.focus(), 50);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditInput("");
  };

  const saveEdit = async (messageId) => {
    if (!editInput.trim()) return;
    try {
      const res = await API.message.editMessage(messageId, editInput.trim());
      if (res.success) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg._id === messageId
              ? {
                ...msg,
                content: editInput.trim(),
                isEdited: true,
                editedAt: res.editedAt || new Date().toISOString(),
              }
              : msg
          )
        );
        setEditingId(null);
        setEditInput("");
      }
    } catch (error) {
      console.error("Edit message failed:", error);
    }
  };

  // ── Delete message ──
  const handleDelete = async (messageId, deleteType = "FOR_ME") => {
    try {
      const res = await API.message.deleteMessage(messageId, deleteType);
      if (res?.success) {
        // Remove the message immediately from the current chat view.
        setMessages((prev) => prev.filter((msg) => msg._id !== messageId));
        setDeleteMenuMsgId(null);
      }
    } catch (error) {
      console.error("Delete failed:", error);
    }
  };

  // ── Clear chat ──
  const handleClearChat = async () => {
    try {
      await API.message.clearChat(friendId);
      setMessages([]);
    } catch (error) {
      console.error("Clear chat failed:", error);
    }
  };

  // ── Online status ──
  useEffect(() => {
    const fetchOnlineStatus = async () => {
      try {
        const res = await API.status.getOnlineStatus(friendId);
        console.log("Fetched online status:", res);
        if (res.success) {
          setIsOnline(res.isOnline);
          setLastSeen(res.lastSeen || null);
        }
      } catch (error) {
        console.error("Fetch online status failed:", error);
      }
    };
    if (friendId) fetchOnlineStatus();
  }, [friendId]);

  // ── Socket events ──
  useEffect(() => {
    if (!userData || !friendId) return;
  
    const joinRoom = () => {
    socket.emit("joinChatRoom", friendId);
  };

  if (socket.connected) joinRoom();
   socket.on("connect", joinRoom);

    const handleNewMessage = (msg) => {
      if (msg.sender === friendId && msg.receiver === userData._id) {
        if(!messages.some((m) => m._id === msg._id)) {
        setMessages((prev) => [...prev, msg]);
        }
      }
    };

    const handleChangeOnlineStatus = (data) => {
      if (data.userId === friendId) {
        setIsOnline(data.isOnline);        
      }
    };

    const handleMessagesRead = (data) => {
      if (data.userId === friendId && data.friendId === userData._id) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.sender === userData._id
              ? { ...msg, isRead: true, readAt: data.readAt || new Date().toISOString() }
              : msg
          )
        );
      }
    };

    const handleMessageDeleted = (data) => {
      if (data.sender === friendId && data.receiver === userData._id) {
        setMessages((prev) => prev.filter((msg) => msg._id !== data.messageId));
      }
    };

    const handleMessageEdited = (data) => {
      // Optional: if your backend emits messageEdited to the receiver
      if (data.sender === friendId) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg._id === data.messageId
              ? { ...msg, content: data.content, isEdited: true, editedAt: data.editedAt }
              : msg
          )
        );
      }
    };

    socket.on("newMessage", handleNewMessage);
    socket.on("statusChanged", handleChangeOnlineStatus);
    socket.on("messagesRead", handleMessagesRead);
    socket.on("messageDeleted", handleMessageDeleted);
    socket.on("messageEdited", handleMessageEdited);

    return () => {
      socket.off("newMessage", handleNewMessage);
      socket.off("statusChanged", handleChangeOnlineStatus);
      socket.off("messagesRead", handleMessagesRead);
      socket.off("messageDeleted", handleMessageDeleted);
      socket.off("messageEdited", handleMessageEdited);
      socket.emit("leaveChatRoom", friendId);
       socket.off("connect", joinRoom);
    };
  }, [userData, friendId]);

  // ── Close info panel on outside click ──
  useEffect(() => {
    const handler = () => {
      setInfoMsgId(null);
      setDeleteMenuMsgId(null);
    };
    if (infoMsgId || deleteMenuMsgId) {
      document.addEventListener("click", handler);
    }
    return () => document.removeEventListener("click", handler);
  }, [infoMsgId, deleteMenuMsgId]);

  if (loading) {
    return (
      <div className="flex flex-col h-full items-center justify-center bg-[#f0f2f5]">
        <div className="w-8 h-8 border-4 border-green-400 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-gray-400 mt-3">Loading messages...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[#f0f2f5]">

      {/* ── Header ── */}
      <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-gray-100 shadow-sm flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-green-800 font-semibold text-sm flex-shrink-0">
            {getInitials(friendData?.name)}
          </div>
          <div>
            <h2 className="font-semibold text-[15px] text-gray-900 leading-tight">
              {friendData?.name || "User"}
            </h2>
            <p className="text-xs text-green-500">
              {isOnline
                ? "Online"
                : lastSeen
                  ? `Last seen at ${formatDateTime(lastSeen)}`
                  : "Offline"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => navigate("/")}
            className="ml-2 text-xs px-3 py-1.5 rounded-full border border-gray-200 text-gray-500 hover:bg-gray-100 transition"
          >
            Close
          </button>
          <button
            onClick={handleClearChat}
            className="ml-1 text-xs px-3 py-1.5 rounded-full border border-red-200 text-red-500 hover:bg-red-50 transition"
          >
            Clear chat
          </button>
        </div>
      </div>

      {/* ── Messages ── */}
      <div
        className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-1"
        onScroll={handleScroll}
      >
        <div className="flex justify-center mb-2">
          <span className="text-[11px] text-gray-500 bg-[#d4d6d9] px-3 py-0.5 rounded-full">
            Today
          </span>
        </div>

        {messages.length === 0 ? (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-sm text-gray-400">No messages yet. Say hi! 👋</p>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isMe = msg.sender !== friendId;
            const isEditingThis = editingId === msg._id;
            const isInfoOpen = infoMsgId === msg._id;
            const isDeleteMenuOpen = deleteMenuMsgId === msg._id;

            return (
              <div
                key={msg._id || index}
                className={`flex flex-col ${isMe ? "items-end" : "items-start"} group`}
              >
                {/* ── Action buttons (my messages only) ── */}
                <div className="flex gap-1 mb-0.5 opacity-0 group-hover:opacity-100 transition-opacity duration-150">
                  {isMe && (
                    <>
                      {/* Edit button */}
                      <button
                        onClick={() => startEdit(msg)}
                        className="text-[10px] px-2 py-0.5 rounded-full border border-gray-200 bg-white text-gray-500 hover:bg-gray-100 flex items-center gap-1 transition"
                        title="Edit message"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        Edit
                      </button>

                      {/* Info button */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setInfoMsgId(isInfoOpen ? null : msg._id);
                          setDeleteMenuMsgId(null);
                          setEditingId(null);
                        }}
                        className="text-[10px] px-2 py-0.5 rounded-full border border-gray-200 bg-white text-gray-500 hover:bg-gray-100 flex items-center gap-1 transition"
                        title="Message info"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        Info
                      </button>
                    </>
                  )}

                  {/* Delete button opens the delete menu for either side of the chat. */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteMenuMsgId(isDeleteMenuOpen ? null : msg._id);
                      setInfoMsgId(null);
                      setEditingId(null);
                    }}
                    className="text-[10px] px-2 py-0.5 rounded-full border border-red-200 bg-white text-red-400 hover:bg-red-50 flex items-center gap-1 transition"
                    title="Delete message"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                    Delete
                  </button>
                </div>

                {/* Delete menu keeps the current behavior but adds "for me" and "for everyone" choices. */}
                {deleteMenuMsgId === msg._id && (
                  <div
                    className={`mb-1 w-44 rounded-xl border border-gray-100 bg-white shadow-lg p-1 ${isMe ? "self-end" : "self-start"}`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => handleDelete(msg._id, "FOR_ME")}
                      className="w-full text-left text-xs px-3 py-2 rounded-lg hover:bg-gray-50 text-gray-700"
                    >
                      Delete for Me
                    </button>
                    {isMe && (
                      <button
                        onClick={() => handleDelete(msg._id, "FOR_EVERYONE")}
                        className="w-full text-left text-xs px-3 py-2 rounded-lg hover:bg-red-50 text-red-500"
                      >
                        Delete for Everyone
                      </button>
                    )}
                    <button
                      onClick={() => setDeleteMenuMsgId(null)}
                      className="w-full text-left text-xs px-3 py-2 rounded-lg hover:bg-gray-50 text-gray-500"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {/* ── Message bubble ── */}
                <div className="relative max-w-[65%]">
                  <div
                    className={`px-3 py-2 rounded-lg text-sm leading-relaxed shadow-sm
                      ${isMe
                        ? "bg-[#d9fdd3] text-gray-900 rounded-br-none"
                        : "bg-white text-gray-900 rounded-bl-none border border-gray-100"
                      }`}
                  >
                    <p>{msg.content}</p>
                    <div className="flex items-center justify-end gap-1 mt-0.5">
                      {/* ✅ "edited" label */}
                      {msg.isEdited && (
                        <span className="text-[10px] text-gray-400 italic">edited</span>
                      )}
                      <span className="text-[10px] text-gray-400">{formatTime(msg.createdAt)}</span>
                      {isMe && (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          className={`w-3.5 h-3.5 ${msg.isRead ? "text-sky-400" : "text-gray-400"}`}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                        >
                          {msg.isRead ? (
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
                              d="M4.5 12.75l6 6 9-11.25M4.5 12.75l6 6M10.5 18.75l9-11.25" />
                          ) : (
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
                              d="M4.5 12.75l6 6 9-11.25" />
                          )}
                        </svg>
                      )}
                    </div>
                  </div>
                </div>

                {/* ── Inline edit bar ── */}
                {isEditingThis && (
                  <div className="flex items-center gap-2 mt-1 max-w-[65%] w-full">
                    <input
                      ref={editInputRef}
                      type="text"
                      value={editInput}
                      onChange={(e) => setEditInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") { e.preventDefault(); saveEdit(msg._id); }
                        if (e.key === "Escape") cancelEdit();
                      }}
                      className="flex-1 bg-white border border-gray-300 rounded-full px-3 py-1.5 text-sm text-gray-800 outline-none focus:border-green-400 transition"
                    />
                    <button
                      onClick={() => saveEdit(msg._id)}
                      className="text-xs px-3 py-1.5 rounded-full bg-green-500 text-white hover:bg-green-600 transition"
                    >
                      Save
                    </button>
                    <button
                      onClick={cancelEdit}
                      className="text-xs px-3 py-1.5 rounded-full border border-gray-200 text-gray-500 hover:bg-gray-100 transition"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                {/* ── Info tooltip ── */}
                {isInfoOpen && isMe && (
                  <div
                    className="mt-1 bg-white border border-gray-100 rounded-xl shadow-md px-3 py-2.5 text-[12px] min-w-[180px]"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Sent at */}
                    <div className="flex items-center gap-2 mb-1.5">
                      <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                      </svg>
                      <span className="text-gray-500">Sent</span>
                      <span className="ml-auto font-medium text-gray-700">{formatDateTime(msg.createdAt)}</span>
                    </div>

                    {/* Read at */}
                    <div className="flex items-center gap-2 mb-1.5">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className={`w-3.5 h-3.5 ${msg.isRead ? "text-sky-400" : "text-gray-300"}`}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
                          d="M4.5 12.75l6 6 9-11.25M4.5 12.75l6 6M10.5 18.75l9-11.25" />
                      </svg>
                      <span className="text-gray-500">Read at</span>
                      <span className="ml-auto font-medium text-gray-700">
                        {msg.isRead ? formatDateTime(msg.readAt) : "Not read yet"}
                      </span>
                    </div>

                    {/* Edited at (only if edited) */}
                    {msg.isEdited && (
                      <div className="flex items-center gap-2">
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        <span className="text-gray-500">Edited at</span>
                        <span className="ml-auto font-medium text-gray-700">{formatDateTime(msg.editedAt)}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* ── Input bar ── */}
      <div className="flex items-center gap-2 px-3 py-2.5 bg-[#f0f2f5] flex-shrink-0">
        <button className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-200 text-gray-500 transition flex-shrink-0">
          <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </button>

        <div className="flex-1 flex items-center bg-white rounded-full px-4 gap-2 border border-gray-100">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleSendMessage(); } }}
            placeholder="Type a message..."
            className="flex-1 bg-transparent py-2.5 text-sm text-gray-800 placeholder-gray-400 outline-none"
          />
          <button className="text-gray-400 hover:text-gray-600 transition flex-shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.586-6.586a4 4 0 00-5.656-5.656L5.757 10.757a6 6 0 008.485 8.485l6.364-6.364" />
            </svg>
          </button>
        </div>

        <button
          onClick={handleSendMessage}
          className="w-10 h-10 rounded-full bg-green-500 hover:bg-green-600 active:scale-95 flex items-center justify-center flex-shrink-0 transition"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 text-white translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
        </button>
      </div>

    </div>
  );
};

export default Chat;