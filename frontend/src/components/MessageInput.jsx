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
    <div className="border-t border-gray-200 bg-white px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] flex-shrink-0">
      <form onSubmit={handleSend} className="flex gap-2 items-center">
        {/* Attach button */}
        <button
          type="button"
          className="p-2 hover:bg-gray-100 rounded-full transition text-gray-600"
          title="Attach file"
        >
          <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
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
          className="flex-1 px-4 py-2 bg-gray-100 border border-gray-300 rounded-full focus:outline-none focus:ring-2 focus:ring-green-500 focus:bg-white transition placeholder-gray-500"
        />

        {/* Send button */}
        <button
          type="submit"
          disabled={sending || !content.trim()}
          className="p-2 bg-green-500 text-white rounded-full hover:bg-green-600 disabled:bg-gray-400 transition flex items-center justify-center"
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
              <path d="M16.6915026,12.4744748 L3.50612381,13.2599618 C3.19218622,13.2599618 3.03521743,13.4170592 3.03521743,13.5741566 L1.15159189,20.0151496 C0.8376543,20.8006365 0.99,21.89 1.77946707,22.52 C2.40,22.99 3.50612381,23.1 4.13399899,22.9429026 L21.714504,14.0454487 C22.6563168,13.5741566 23.1272231,12.6315722 22.9702544,11.6889879 L4.13399899,1.01449553 C3.34915502,0.9 2.40734225,0.9 1.77946707,1.4429026 C0.994623095,2.05445081 0.837654326,3.0970351 1.15159189,3.88252198 L3.03521743,10.3235149 C3.03521743,10.4806122 3.19218622,10.5871096 3.50612381,10.5871096 L16.6915026,11.3726229 C16.6915026,11.3726229 17.1624089,11.3726229 17.1624089,10.8429026 L17.1624089,12.1272231 C17.1624089,12.4744748 16.6915026,12.4744748 16.6915026,12.4744748 Z"/>
            </svg>
          )}
        </button>
      </form>
    </div>
  );
}
