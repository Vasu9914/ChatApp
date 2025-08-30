import axios from "axios";
import imageCompression from "browser-image-compression";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { GlobalContext } from "../contexts/GlobalContext.jsx";
import { useMarkAsRead } from "../hooks/useMarkAsRead.js";
import { useSendMessage } from "../hooks/useSendMessage.js";
import socket from "../services/socket.js";

export default function Chat({ friendId, userId }) {
  const [messages, setMessages] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [NewMessages, setNewMessages] = useState("");
  const [messageidDropdown, setMessageidDropdown] = useState(null);
  const sendMessageMutation = useSendMessage();
  const limit = 12;
  const chatBoxRef = useRef(null);
  const markAsReadMutation = useMarkAsRead();
  const scrollTimeoutRef = useRef(null);
  const [sendimage, setSendImage] = useState(null);

  const { backendUrl, token } = useContext(GlobalContext);

  useEffect(() => {
    setMessages([]);
    setPage(0);
    setHasMore(true);
    loadMessages(0);
    if (friendId) {
      socket.emit("joinChatRoom", {
        myId: userId,
        friendId: friendId,
      });
    }
  }, [friendId]);

  useEffect(() => {
    if (!friendId || !userId) return;

    // Mark messages as read when entering chat
    markAsReadMutation.mutate(friendId, {
      onSuccess: () => {
        console.log("Marked messages as read for friend:", friendId);
      },
      onError: (error) => {
        console.error("Failed to mark messages as read:", error);
      },
    });
  }, [friendId, userId]);

  useEffect(() => {
    const handleChatCleared = (data) => {
      console.log("Chat cleared for friend:", data);
      // Compare both possible combinations since either user could be the friend
      if (
        (data.userId === userId && data.friendId === friendId) ||
        (data.userId === friendId && data.friendId === userId)
      ) {
        console.log("Clearing messages for this chat");
        setMessages([]);
        toast.success("Chat cleared successfully");
      }
    };

    socket.on("chatCleared", handleChatCleared);

    return () => {
      socket.off("chatCleared", handleChatCleared);
    };
  }, [friendId, userId]); // Add userId to dependencies
  const loadMessages = useCallback(
    async (pageNum, prevHeight) => {
      if (loading) return;
      setLoading(true);
      try {
        const res = await axios.get(
          `${backendUrl}/api/messages/${friendId}?page=${pageNum}&limit=${limit}`,
          { headers: { token } }
        );

        if (res.data.success) {
          if (res.data.messages.length === 0) {
            setHasMore(false);
            return;
          }

          if (pageNum === 0) {
            setMessages(res.data.messages);
            setTimeout(() => {
              chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
            }, 0);
          } else {
            setMessages((prev) => {
              const existingIds = new Set(prev.map((msg) => msg._id || msg.id));
              const newMessages = res.data.messages.filter(
                (msg) => !existingIds.has(msg._id || msg.id)
              );
              return [...newMessages, ...prev];
            });
            setTimeout(() => {
              chatBoxRef.current.scrollTop =
                chatBoxRef.current.scrollHeight - prevHeight;
            }, 0);
          }
        }
      } catch (err) {
        console.error("Error loading messages:", err);
      } finally {
        setLoading(false);
      }
    },
    [backendUrl, friendId, token, limit, loading]
  );
  const handleCopyMessage = (messageContent) => {
    if (!messageContent) {
      toast.error("No message content to copy");
      setMessageidDropdown(null);
      return;
    }

    navigator.clipboard.writeText(messageContent).then(
      () => {
        toast.success("Message copied to clipboard");
        setMessageidDropdown(null);
      },
      () => {
        toast.error("Failed to copy message");
      }
    );
  };
  const handleScroll = useCallback(() => {
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = setTimeout(() => {
      if (!chatBoxRef.current || loading || !hasMore) return;

      const scrollTop = chatBoxRef.current.scrollTop;
      if (scrollTop <= 50) {
        const prevHeight = chatBoxRef.current.scrollHeight;
        setPage((currentPage) => {
          const newPage = currentPage + 1;
          loadMessages(newPage, prevHeight);
          return newPage;
        });
      }
    }, 150);
  }, [loading, hasMore, loadMessages]);
  const handleDeleteMessage = async (messageId) => {
    try {
      const responce = await axios.delete(
        `${backendUrl}/api/messages/deletemessage`,
        {
          headers: { token },
          data: { messageId },
        }
      );

      if (responce.data.success) {
        toast.success("Message deleted successfully");
        setMessageidDropdown(null);
        setMessages((prev) => prev.filter((msg) => msg._id !== messageId));
      } else {
        toast.error("Failed to delete message");
      }
    } catch (error) {
      console.error("Error deleting message:", error);
      toast.error("Failed to delete message");
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };
  const handleSendMessage = () => {
    if (NewMessages.trim() || sendimage) {
      const trimmedMessage = NewMessages.trim();

      // Create optimistic message object
      const optimisticMessage = {
        _id: `temp-${Date.now()}`, // Temporary ID
        content: trimmedMessage,
        image: sendimage ? URL.createObjectURL(sendimage) : null,
        sender: userId,
        receiver: friendId,
        createdAt: new Date().toISOString(),
        isRead: false,
        status: "sending", // Mark as sending
      };

      // Add message to UI immediately (optimistic UI)
      setMessages((prev) => [...prev, optimisticMessage]);

      // Clear input immediately
      setNewMessages("");
      setSendImage(null);

      // Auto scroll to bottom immediately
      setTimeout(() => {
        if (chatBoxRef.current) {
          chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
        }
      }, 100);

      sendMessageMutation.mutate(
        {
          receiverId: friendId,
          content: trimmedMessage,
          image: sendimage,
        },
        {
          onSuccess: (data) => {
            // Replace optimistic message with real message from server
            setMessages((prev) =>
              prev.map((msg) => {
                if (msg._id === optimisticMessage._id) {
                  console.log(
                    "Replacing optimistic message with server response:",
                    data.message
                  );
                  return { ...data.message, status: "sent" };
                }
                return msg;
              })
            );
            console.log("Message sent successfully:", data);
          },
          onError: (error) => {
            // Mark message as failed instead of removing it
            setMessages((prev) =>
              prev.map((msg) => {
                if (msg._id === optimisticMessage._id) {
                  return { ...msg, status: "failed" };
                }
                return msg;
              })
            );
            toast.error("Failed to send message");
            console.error("Send message error:", error);
          },
        }
      );
    }
  };

  useEffect(() => {
    socket.on("newMessage", (message) => {
      console.log("Received message:", message);

      // Check with both possible property names for compatibility
      const messageSenderId = message.senderId || message.sender;
      const messageReceiverId = message.receiverId || message.receiver;
      console.log("Message sender ID:", messageSenderId);
      console.log("Message receiver ID:", messageReceiverId);
      // Only add message if it's for this chat (either sent to or received from this friend)
      if (messageSenderId === friendId || messageReceiverId === friendId) {
        setMessages((prev) => {
          // Check if this message already exists (to prevent duplicates)
          const existingMessage = prev.find(
            (msg) =>
              msg._id === message._id ||
              (msg.content === message.content &&
                msg.sender === message.sender &&
                Math.abs(
                  new Date(msg.createdAt) - new Date(message.createdAt)
                ) < 1000) // Within 1 second
          );

          if (existingMessage) {
            console.log("Message already exists, skipping duplicate");
            return prev;
          }

          return [...prev, message];
        });

        console.log("Message added to chat:", message);

        // Auto-scroll to bottom for new messages
        setTimeout(() => {
          if (chatBoxRef.current) {
            const isNearBottom =
              chatBoxRef.current.scrollHeight - chatBoxRef.current.scrollTop <
              chatBoxRef.current.clientHeight + 100;

            if (isNearBottom) {
              chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
            }
          }
        }, 100);
      }
    });

    return () => {
      socket.off("newMessage");
    };
  }, [friendId]);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    socket.on("messageDeleted", (messageId) => {
      console.log("Message deleted:", messageId);
      setMessages((prev) =>
        prev.filter((msg) => msg._id !== messageId.messageId)
      );
    });

    return () => {
      socket.off("messageDeleted");
    };
  }, []);
  return (
    <div className="flex flex-col h-full bg-white">
      {/* Messages Container */}
      <div
        ref={chatBoxRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto p-3 relative bg-white min-h-0"
      >
        {loading && page > 0 && (
          <div className="text-center py-2 text-gray-500 text-sm sticky top-0 bg-white/90">
            Loading more messages...
          </div>
        )}

        {messages.map((msg, index) => {
          const isOwn = msg.sender !== friendId;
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
                  } ${msg.status === "sending" ? "opacity-70" : ""}`}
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
                    <div>
                      {msg.content}
                      {/* Status indicator for own messages */}
                      {isOwn && (
                        <span className="ml-2 text-xs opacity-75">
                          {msg.status === "sending" && "⏳"}
                          {msg.status === "sent" && "✓"}
                          {msg.status === "failed" && (
                            <span
                              className="cursor-pointer hover:opacity-100"
                              title="Click to retry"
                              onClick={() => {
                                // Retry sending failed message
                                const retryMessage = {
                                  ...msg,
                                  status: "sending",
                                };
                                setMessages((prev) =>
                                  prev.map((m) =>
                                    m._id === msg._id ? retryMessage : m
                                  )
                                );

                                sendMessageMutation.mutate(
                                  {
                                    receiverId: friendId,
                                    content: msg.content,
                                    image: null, // Cannot retry image messages easily
                                  },
                                  {
                                    onSuccess: (data) => {
                                      setMessages((prev) =>
                                        prev.map((m) =>
                                          m._id === msg._id
                                            ? {
                                                ...data.message,
                                                status: "sent",
                                              }
                                            : m
                                        )
                                      );
                                    },
                                    onError: () => {
                                      setMessages((prev) =>
                                        prev.map((m) =>
                                          m._id === msg._id
                                            ? { ...m, status: "failed" }
                                            : m
                                        )
                                      );
                                    },
                                  }
                                );
                              }}
                            >
                              ❌
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Message options button */}
                  {isOwn && (
                    <button
                      className="absolute -top-2 -right-2 opacity-0 group-hover:opacity-100 bg-gray-600 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs transition-opacity"
                      onClick={() =>
                        setMessageidDropdown(
                          messageidDropdown === msg._id ? null : msg._id
                        )
                      }
                    >
                      ⋮
                    </button>
                  )}
                </div>

                {/* Message dropdown menu */}
                {messageidDropdown === msg._id && (
                  <div
                    className={`absolute top-full mt-1 w-32 bg-white rounded-lg shadow-lg z-50 border ${
                      isOwn ? "right-0" : "left-0"
                    }`}
                  >
                    <button
                      className="block px-3 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                      onClick={() => handleCopyMessage(msg.content)}
                    >
                      Copy
                    </button>

                    {isOwn && (
                      <button
                        className="block px-3 py-2 text-sm text-red-600 hover:bg-gray-100 w-full text-left"
                        onClick={() => handleDeleteMessage(msg._id)}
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
      </div>

      {/* Sending indicator */}
      {sendMessageMutation.isLoading && (
        <div className="text-center py-2 text-green-600 text-sm animate-pulse">
          Sending...
        </div>
      )}

      {/* Message Input - Fixed at bottom */}
      <div className="bg-white px-4 py-3 border-t border-gray-200 flex-shrink-0">
        {/* Image Preview */}
        {sendimage && (
          <div className="mb-3 flex items-center justify-between bg-gray-50 p-3 rounded-lg">
            <div className="flex items-center space-x-3">
              <img
                src={URL.createObjectURL(sendimage)}
                alt="Preview"
                className="w-16 h-16 object-cover rounded-lg"
              />
              <span className="text-sm text-gray-600">{sendimage.name}</span>
            </div>
            <button
              onClick={() => setSendImage(null)}
              className="text-red-500 hover:text-red-700 p-1"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        )}

        <div className="flex items-center space-x-3">
          <input
            type="file"
            accept="image/*"
            onChange={async (e) => {
              const file = e.target.files[0];
              if (file) {
                // Validate file size (max 10MB)
                if (file.size > 10 * 1024 * 1024) {
                  alert("Image size should be less than 10MB");
                  return;
                }
                try {
                  // Compress image before sending
                  const compressedFile = await imageCompression(file, {
                    maxSizeMB: 1,
                    maxWidthOrHeight: 1280,
                    useWebWorker: true,
                  });
                  setSendImage(compressedFile);
                  console.log("Selected image (compressed):", compressedFile);
                } catch (err) {
                  console.error("Image compression failed:", err);
                  setSendImage(file); // fallback to original
                }
              }
            }}
            className="hidden"
            id="imageUpload"
          />
          <label
            htmlFor="imageUpload"
            className="cursor-pointer bg-gray-200 p-2 rounded-full hover:bg-gray-300 transition-colors"
          >
            <svg
              className="w-5 h-5 text-gray-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          </label>

          <input
            type="text"
            value={NewMessages}
            onChange={(e) => setNewMessages(e.target.value)}
            onKeyPress={handleKeyPress}
            disabled={sendMessageMutation.isLoading}
            placeholder="Type a message..."
            className="flex-1 px-4 py-2 bg-gray-100 rounded-full focus:outline-none focus:ring-2 focus:ring-green-500 focus:bg-white"
          />
          <button
            onClick={handleSendMessage}
            disabled={
              sendMessageMutation.isLoading ||
              (!NewMessages.trim() && !sendimage)
            }
            className={`bg-green-500 text-white p-2 rounded-full hover:bg-green-600 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors
              ${
                sendMessageMutation.isLoading
                  ? "opacity-50 cursor-not-allowed"
                  : ""
              }
              `}
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Click outside to close dropdowns */}
      {messageidDropdown && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setMessageidDropdown(null)}
        />
      )}
    </div>
  );
}
