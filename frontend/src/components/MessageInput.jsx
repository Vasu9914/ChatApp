import { useEffect, useState, useRef } from "react";
import { sendMessage } from "../api/messagesApi.js";
import { toast } from "react-toastify";

export default function MessageInput({ friendId, userId, setMessages }) {
  const [content, setContent] = useState("");
  const [sending, setSending] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!sending) {
      inputRef.current?.focus();
    }
  }, [sending]);

  const handleSend = async (e) => {
    e.preventDefault();

    if (!content.trim()) {
      toast.error("Message cannot be empty");
      return;
    }

    setSending(true);
    try {
      const response = await sendMessage({
        receiverId: friendId,
        content: content.trim(),
        image: null,
      });

      if (response.success) {
        setContent("");
      }
    } catch (error) {
      console.error("Error sending message:", error);
    } finally {
      setSending(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(e);
    }
  };

  return (
    <div className="bg-[#f0f2f5] px-3 py-2 flex-shrink-0">
      <form onSubmit={handleSend} className="flex gap-2 items-center">
        {/* Attach button */}
        <button
          type="button"
          className="p-2 hover:bg-gray-200 rounded-full transition text-gray-600 flex-shrink-0"
          title="Attach file"
        >
          <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M16.5 6v11.5c0 2.21-1.79 4-4 4s-4-1.79-4-4V5a2.5 2.5 0 0 1 5 0v10.5c0 .55-.45 1-1 1s-1-.45-1-1V6H10v9.5a2.5 2.5 0 0 0 5 0V5c0-2.21-1.79-4-4-4S7 2.79 7 5v12.5c0 3.04 2.46 5.5 5.5 5.5s5.5-2.46 5.5-5.5V6h-1.5z"/>
          </svg>
        </button>

        {/* Message input */}
        <input
          ref={inputRef}
          type="text"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Type a message..."
          disabled={sending}
          className="flex-1 px-4 py-2 bg-white border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition placeholder-gray-500 text-sm"
        />

        {/* Send button */}
        <button
          type="submit"
          disabled={sending || !content.trim()}
          className="p-2 bg-[#00a884] text-white rounded-full hover:bg-[#008f6f] disabled:bg-gray-300 transition flex items-center justify-center flex-shrink-0"
          title="Send message"
        >
          {sending ? (
            <svg className="w-5 h-5 animate-spin" fill="currentColor" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="1" opacity="0.3" />
              <circle cx="12" cy="5" r="1" />
              <circle cx="17" cy="7" r="1" opacity="0.3" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
            </svg>
          )}
        </button>
      </form>
    </div>
  );
}
