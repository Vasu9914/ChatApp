import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { deleteMessage, getMessages } from "../api/messagesApi.js";
import { useMarkAsRead } from "../hooks/useMarkAsRead.js";
import { useSendMessage } from "../hooks/useSendMessage.js";
import socket from "../services/socket.js";
import {
  copyToClipboard,
  scrollToBottom,
  createFilePreview,
} from "../utils/helpers.js";
import FileUpload from "./FileUpload.jsx";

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

  const loadMessages = useCallback(
    async (pageNum, prevHeight) => {
      if (loading) return;
      setLoading(true);
      try {
        const res = await getMessages(friendId, pageNum + 1, limit);

        console.log("Messages API response:", res);

        if (res.success) {
          if (res.messages.length === 0) {
            setHasMore(false);
            return;
          }

          if (pageNum === 0) {
            setMessages(res.messages);
            setTimeout(() => {
              scrollToBottom(chatBoxRef.current, false);
            }, 0);
          } else {
            setMessages((prev) => {
              const existingIds = new Set(prev.map((msg) => msg._id || msg.id));
              const newMessages = res.messages.filter(
                (msg) => !existingIds.has(msg._id || msg.id)
              );
              return [...newMessages, ...prev];
            });
            setTimeout(() => {
              if (chatBoxRef.current) {
                chatBoxRef.current.scrollTop =
                  chatBoxRef.current.scrollHeight - prevHeight;
              }
            }, 0);
          }
        } else {
          console.error("Failed to load messages:", res.message);
          toast.error("Failed to load messages");
        }
      } catch (err) {
        console.error("Error loading messages:", err);
        toast.error("Failed to load messages");
      } finally {
        setLoading(false);
      }
    },
    [friendId, limit, loading]
  );
  const handleCopyMessage = async (messageContent) => {
    if (!messageContent) {
      toast.error("No message content to copy");
      setMessageidDropdown(null);
      return;
    }

    const success = await copyToClipboard(messageContent);
    if (success) {
      toast.success("Message copied to clipboard");
    } else {
      toast.error("Failed to copy message");
    }
    setMessageidDropdown(null);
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
      const success = await deleteMessage(messageId);

      if (success) {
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
        image: sendimage ? createFilePreview(sendimage) : null,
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
        scrollToBottom(chatBoxRef.current, true);
      }, 100);

      // Send message with clean handlers
      sendMessageMutation.mutate(
        {
          receiverId: friendId,
          content: trimmedMessage,
          image: sendimage,
        },
        {
          onSuccess: (data) => handleSendSuccess(data, optimisticMessage),
          onError: (error) => handleSendError(error, optimisticMessage),
        }
      );
    }
  };

  // Separate handler for successful message sending
  const handleSendSuccess = (data, optimisticMessage) => {
    console.log("Send message API response:", data);

    setMessages((prev) => {
      const updatedMessages = prev.map((msg) => {
        if (msg._id === optimisticMessage._id) {
          console.log(
            "Replacing optimistic message with server response:",
            data.message
          );
          return { ...data.message, status: "sent" };
        }
        return msg;
      });
      console.log("Messages after replacement:", updatedMessages);
      return updatedMessages;
    });

    console.log("Message sent successfully:", data);
  };

  // Separate handler for failed message sending
  const handleSendError = (error, optimisticMessage) => {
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
  };

  // Handler for retrying failed messages
  const handleRetryMessage = (msg) => {
    // Mark message as sending
    const retryMessage = { ...msg, status: "sending" };
    setMessages((prev) =>
      prev.map((m) => (m._id === msg._id ? retryMessage : m))
    );

    // Retry sending with clean handlers
    sendMessageMutation.mutate(
      {
        receiverId: friendId,
        content: msg.content,
        image: null, // Cannot retry image messages easily
      },
      {
        onSuccess: (data) => handleRetrySuccess(data, msg._id),
        onError: () => handleRetryError(msg._id),
      }
    );
  };

  // Handler for successful retry
  const handleRetrySuccess = (data, messageId) => {
    setMessages((prev) =>
      prev.map((m) =>
        m._id === messageId ? { ...data.message, status: "sent" } : m
      )
    );
  };

  // Handler for failed retry
  const handleRetryError = (messageId) => {
    setMessages((prev) =>
      prev.map((m) => (m._id === messageId ? { ...m, status: "failed" } : m))
    );
  };

  useEffect(() => {
    socket.on("newMessage", (message) => {
      console.log("Received socket message:", message);

      // Check with both possible property names for compatibility
      const messageSenderId = message.senderId || message.sender;
      const messageReceiverId = message.receiverId || message.receiver;

      // Don't add messages that the current user sent (they're already added via optimistic UI)
      if (messageSenderId === userId) {
        console.log("Skipping own message from socket to prevent duplicate");
        return;
      }

      // Only add message if it's from this friend to current user
      if (messageSenderId === friendId && messageReceiverId === userId) {
        setMessages((prev) => {
          // Check if this message already exists (to prevent duplicates)
          const existingMessage = prev.find(
            (msg) =>
              msg._id === message._id ||
              (msg.content === message.content &&
                (msg.sender === messageSenderId ||
                  msg.senderId === messageSenderId) &&
                Math.abs(
                  new Date(msg.createdAt) - new Date(message.createdAt)
                ) < 2000) // Within 2 seconds
          );

          if (existingMessage) {
            console.log("Message already exists, skipping duplicate:", message);
            return prev;
          }

          console.log("Adding new message from friend:", message);
          return [...prev, message];
        });

        // Auto-scroll to bottom for new messages
        setTimeout(() => {
          if (chatBoxRef.current) {
            const isNearBottom =
              chatBoxRef.current.scrollHeight - chatBoxRef.current.scrollTop <
              chatBoxRef.current.clientHeight + 100;

            if (isNearBottom) {
              scrollToBottom(chatBoxRef.current, true);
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
                              onClick={() => handleRetryMessage(msg)}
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
        {/* File Upload with Preview */}
        <FileUpload
          onFileSelect={setSendImage}
          onFileRemove={() => setSendImage(null)}
          selectedFile={sendimage}
          accept="image/*"
          maxSizeMB={10}
          compressionOptions={{
            maxSizeMB: 1,
            maxWidthOrHeight: 1280,
            useWebWorker: true,
          }}
          className="mb-3"
          showPreview={true}
          previewSize="w-16 h-16"
        />

        <div className="flex items-center space-x-3">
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
