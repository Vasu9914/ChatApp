import { useChat } from "../contexts/ChatContext.jsx";

export default function MessageList() {
  const {
    messages,
    deleteMsg,
    copyMessage,
    dropdownId,
    setDropdownId,
    chatBoxRef,
    handleScroll,
    loading,
    page,
    hasMore,
    userId,
  } = useChat();

  return (
    <div
      ref={chatBoxRef}
      onScroll={handleScroll}
      className="flex-1 overflow-y-auto p-3 relative bg-white min-h-0"
    >
      {loading && page > 0 && (
        <div className="text-center py-2 text-gray-500 text-sm sticky top-0 bg-white/90">
          Loading more...
        </div>
      )}

      {messages.map((msg, index) => {
        // Determine ownership by comparing message sender to current userId
        const msgSender = msg.sender? String(msg.sender) : String(msg.senderId || "");
        const isOwn = msgSender === String(userId);
        return (
          <div
            key={index}
            className={`mt-2 flex ${isOwn ? "justify-end" : "justify-start"}`}
          >
            <div className="relative group">
              <div
                className={`px-3 py-2 rounded-lg text-sm max-w-xs relative ${
                  isOwn
                    ? "bg-blue-500 text-white"
                    : "bg-gray-200 text-gray-800"
                } ${
                  msg.status === "sending" || msg.status === "failed" 
                    ? "opacity-50" 
                    : ""
                }`}
              >
                {msg.content == "" ? (
                  <img
                    src={msg.image}
                    alt="Message"
                    className="max-w-full h-auto rounded-lg"
                    onClick={() => {
                      window.open(msg.image, "_blank");
                    }}
                  />
                ) : (
                  <div>{msg.content}</div>
                )}

                {/* Message options button */}
                {isOwn && (
                  <button
                    className="absolute -top-2 -right-2 opacity-0 group-hover:opacity-100 bg-gray-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs transition-opacity"
                    onClick={() =>
                      setDropdownId(dropdownId === msg._id ? null : msg._id)
                    }
                  >
                    ⋮
                  </button>
                )}
              </div>

              {/* Message dropdown menu */}
              {dropdownId === msg._id && (
                <div
                  className={`absolute top-full mt-1 w-32 bg-white rounded-lg shadow-lg z-50 border ${
                    isOwn ? "right-0" : "left-0"
                  }`}
                >
                  <button
                    className="block px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                    onClick={() => copyMessage(msg.content)}
                  >
                    Copy
                  </button>

                  {isOwn && (
                    <button
                      className="block px-3 py-2 text-sm text-red-600 hover:bg-gray-100 w-full text-left"
                      onClick={() => deleteMsg(msg._id)}
                    >
                      Delete
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {!hasMore && messages.length > 0 && (
        <div className="text-center py-2 text-gray-400 text-xs">
          No more messages
        </div>
      )}

      {/* Click outside to close dropdowns */}
      {dropdownId && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setDropdownId(null)}
        />
      )}
    </div>
  );
}
