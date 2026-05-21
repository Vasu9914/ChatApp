import { useEffect, useRef, useState, forwardRef } from "react";

const MessageList = forwardRef(function MessageList({ messages, userId, onDelete, onLoadMore, loadingOlder }, ref) {
  const messagesEndRef = useRef(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const containerRef = ref || useRef(null);

  // Note: scrolling is controlled by parent (Chat) to allow preserving
  // scroll position when prepending older messages. This component only
  // notifies parent via `onLoadMore` when the user scrolls to the top.

  const handleScroll = (e) => {
    const el = e.target;
    if (el.scrollTop <= 50 && typeof onLoadMore === "function" && !loadingOlder) {
      onLoadMore();
    }
  };

  return (
    <div ref={containerRef} onScroll={handleScroll} className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 space-y-2 bg-gradient-to-b from-gray-50 to-white">
      {loadingOlder && (
        <div className="sticky top-0 z-10 flex justify-center py-2">
          <div className="rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-gray-600 shadow-sm border border-gray-200">
            Loading older messages...
          </div>
        </div>
      )}

      {messages.length === 0 ? (
        <div className="flex items-center justify-center h-full">
          <div className="text-center">
            <p className="text-gray-500 text-lg">No messages yet</p>
            <p className="text-gray-400 text-lg mt-2">Start a conversation... </p>
          </div>
        </div>
      ) : (
        messages.map((message) => (
          <div
            key={message._id}
            className={`flex gap-2 group ${
              message.sender === userId ? "justify-end" : "justify-start"
            }`}
          >
            <div className="relative flex items-end gap-2 max-w-xs sm:max-w-sm lg:max-w-md">
              {/* Message Bubble */}
              <div
                className={`px-4 py-2 rounded-2xl shadow-sm transition ${
                  message.sender === userId
                    ? "bg-green-500 text-white rounded-br-none"
                    : "bg-white text-gray-900 border border-gray-200 rounded-bl-none"
                }`}
              >
                {message.image && (
                  <img
                    src={message.image}
                    alt="message"
                    className="max-w-xs rounded-lg mb-2"
                  />
                )}
                <p className="break-words leading-relaxed">{message.content}</p>
                <p
                  className={`text-xs mt-1 flex items-center gap-1 ${
                    message.sender === userId
                      ? "text-green-100"
                      : "text-gray-500"
                  }`}
                >
                  {new Date(message.createdAt).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                  {message.sender === userId && (
                    <span title={message.isRead ? "Read" : "Sent"}>
                      {message.isRead ? "✓✓" : "✓"}
                    </span>
                  )}
                </p>
              </div>

              {/* Dropdown Menu - Only for sender's messages */}
              {message.sender === userId && (
                <div className="relative">
                  <button
                    onClick={() => setOpenMenuId(openMenuId === message._id ? null : message._id)}
                    className="p-1 rounded-full hover:bg-gray-200 opacity-0 group-hover:opacity-100 transition-opacity text-gray-600"
                    title="Message options"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <circle cx="6" cy="12" r="2" />
                      <circle cx="12" cy="12" r="2" />
                      <circle cx="18" cy="12" r="2" />
                    </svg>
                  </button>

                  {openMenuId === message._id && (
                    <div className="absolute right-0 top-full mt-2 w-40 bg-white rounded-lg shadow-lg border border-gray-200 z-50">
                      <button
                        onClick={() => {
                          onDelete(message._id);
                          setOpenMenuId(null);
                        }}
                        className="block w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 rounded-lg font-medium transition"
                      >
                         Delete
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))
      )}
      <div ref={messagesEndRef} />
    </div>
  );
});

export default MessageList;
