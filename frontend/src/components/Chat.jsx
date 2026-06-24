import { useEffect, useState } from "react";
import { getMessages } from "../api/messagesApi.js";
import MessageList from "./MessageList.jsx";
import MessageInput from "./MessageInput.jsx";
import socket from "../services/socket.js";
import API from "../api/index.js";

export default function Chat({ friendId, userId }) {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  // ✅ Fetch messages (simple)
  useEffect(() => {
    if (!friendId) return;

    const fetchMessages = async () => {
      setLoading(true);
      try {
        const res = await getMessages(friendId);
        if (res.success) {
          setMessages(res.messages || []);
        }
      } catch (err) {
        console.error("Error fetching messages:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchMessages();
  }, [friendId]);

  // ✅ Delete message (ONLY API + UI update)
  const handleDelete = async (messageId) => {
    try {
      await API.message.deleteMessage(messageId);

      setMessages((prev) =>
        prev.filter((msg) => msg._id !== messageId)
      );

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
    const handleNewMessage = (msg) => {
      setMessages((prev) => [...prev, msg]);
    };

    socket.on("newMessage", handleNewMessage);

    return () => {
      socket.off("newMessage", handleNewMessage);
    };
  }, []);

  
  
  

  return (
    <div className="flex flex-col h-full bg-[#efeae2]">

      {/* Messages */}
      <MessageList
        messages={messages}
        userId={userId}
        onDelete={handleDelete}
      />

      {/* Input */}
      <MessageInput
        friendId={friendId}
        userId={userId}
        setMessages={setMessages}
      />

      {/* Optional Clear Button */}
      <button
        onClick={handleClearChat}
        className="absolute top-2 right-2 bg-red-500 text-white px-3 py-1 rounded"
      >
        Clear Chat
      </button>
    </div>
  );
}