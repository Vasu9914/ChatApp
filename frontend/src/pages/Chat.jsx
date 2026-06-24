import React, { useEffect, useRef, useState } from "react";
import { useParams, useLocation } from "react-router-dom";
import { getMessages } from "../api/messagesApi.js";
import socket from "../services/socket.js";
import API from "../api/index.js";

const getInitials = (name = "") =>
  name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);

const formatTime = (dateStr) => {
  const d = new Date(dateStr || Date.now());
  let h = d.getHours(), m = d.getMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, "0")} ${ampm}`;
};

const Chat = () => {
  const { friendId } = useParams();
  const location = useLocation();
  const friend = location.state?.friend;

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [input, setInput] = useState("");

  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => { scrollToBottom(); }, [messages]);

  useEffect(() => {
    if (!friendId) return;
    const fetchMessages = async () => {
      setLoading(true);
      try {
        const res = await getMessages(friendId);
        if (res.success) setMessages(res.messages || []);
      } catch (err) {
        console.error("Error fetching messages:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchMessages();
  }, [friendId]);

  const handleSendMessage = async () => {
    if (!input.trim()) return;
    try {
      const res = await API.message.sendMessage({ receiverId: friendId, content: input });
      if (res.success) {
        setMessages((prev) => [...prev, res.message]);
        setInput("");
      }
    } catch (error) {
      console.error("Send message failed:", error);
    }
  };

  const handleDelete = async (messageId) => {
    try {
      await API.message.deleteMessage(messageId);
      setMessages((prev) => prev.filter((msg) => msg._id !== messageId));
    } catch (error) {
      console.error("Delete failed:", error);
    }
  };

  const handleClearChat = async () => {
    try {
      await API.message.clearChat(friendId);
      setMessages([]);
    } catch (error) {
      console.error("Clear chat failed:", error);
    }
  };

  useEffect(() => {
    const handleNewMessage = (msg) => setMessages((prev) => [...prev, msg]);
    socket.on("newMessage", handleNewMessage);
    return () => socket.off("newMessage", handleNewMessage);
  }, []);

  // ── Loading state ──
  if (loading) {
    return (
      <div className="flex flex-col h-full items-center justify-center bg-[#f0f2f5]">
        <div className="w-8 h-8 border-4 border-green-400 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-gray-400 mt-3">Loading messages...</p>
      </div>
    );
  }

  return (
    // ✅ h-full instead of h-screen — fills the right panel of Dashboard
    <div className="flex flex-col h-full bg-[#f0f2f5]">

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-white border-b border-gray-100 shadow-sm flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center text-green-800 font-semibold text-sm flex-shrink-0">
            {getInitials(friend?.name)}
          </div>
          <div>
            <h2 className="font-semibold text-[15px] text-gray-900 leading-tight">
              {friend?.name || "User"}
            </h2>
            <p className="text-xs text-green-500">online</p>
          </div>
        </div>

        <div className="flex items-center gap-1">                    
          <button
            onClick={handleClearChat}
            className="ml-1 text-xs px-3 py-1.5 rounded-full border border-red-200 text-red-500 hover:bg-red-50 transition"
          >
            Clear chat
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-1">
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
          messages.map((msg) => {
            const isMe = msg.sender !== friendId;
            return (
              <div key={msg._id} className={`flex ${isMe ? "justify-end" : "justify-start"} group`}>
                <div className="relative max-w-[65%]">
                  <div className={`px-3 py-2 rounded-lg text-sm leading-relaxed shadow-sm
                    ${isMe
                      ? "bg-[#d9fdd3] text-gray-900 rounded-br-none"
                      : "bg-white text-gray-900 rounded-bl-none border border-gray-100"
                    }`}
                  >
                    <p>{msg.content}</p>
                    <div className="flex items-center justify-end gap-1 mt-0.5">
                      <span className="text-[10px] text-gray-400">{formatTime(msg.createdAt)}</span>
                      {isMe && (
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-3.5 h-3.5 text-sky-400" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4.5 12.75l6 6 9-11.25M4.5 12.75l6 6" />
                        </svg>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDelete(msg._id)}
                    className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 text-white rounded-full text-[10px] items-center justify-center hidden group-hover:flex transition"
                    title="Delete"
                  >
                    ✕
                  </button>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input bar */}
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