import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
  deleteMessage,
  getMessages,
  sendMessage as sendMessageApi,
  markAsRead,
} from "../api/messagesApi.js";
import socket from "../services/socket.js";
import { UserContext } from "../contexts/UserContext.jsx";
import {
  copyToClipboard,
  scrollToBottom,
  createFilePreview,
} from "../utils/helpers.js";

export default function useChatMessages(friendId, userId) {
  const { userData } = useContext(UserContext);

  // UI state
  const [messages, setMessages] = useState([]);
  const [ui, setUi] = useState({
    page: 0,
    hasMore: true,
    loading: false,
    sending: false,
    newMessage: "",
    dropdownId: null,
    sendImage: null,
  });

  // Shorthand accessors to keep rest of code unchanged
  const { page, hasMore, loading, sending, newMessage, dropdownId, sendImage } = ui;
  const setPage = (val) => setUi((u) => ({ ...u, page: typeof val === "function" ? val(u.page) : val }));
  const setHasMore = (val) => setUi((u) => ({ ...u, hasMore: typeof val === "function" ? val(u.hasMore) : val }));
  const setLoading = (val) => setUi((u) => ({ ...u, loading: typeof val === "function" ? val(u.loading) : val }));
  const setSending = (val) => setUi((u) => ({ ...u, sending: typeof val === "function" ? val(u.sending) : val }));
  const setNewMessage = (val) => setUi((u) => ({ ...u, newMessage: typeof val === "function" ? val(u.newMessage) : val }));
  const setDropdownId = (val) => setUi((u) => ({ ...u, dropdownId: typeof val === "function" ? val(u.dropdownId) : val }));
  const setSendImage = (val) => setUi((u) => ({ ...u, sendImage: typeof val === "function" ? val(u.sendImage) : val }));

  // Refs
  const chatBoxRef = useRef(null);
  const scrollTimeoutRef = useRef(null);

  const limit = 12;

  // Load messages (paginated)
  const loadMessages = useCallback(
    async (pageNum, prevHeight) => {
      if (loading) return;
      setLoading(true);
      try {
        const res = await getMessages(friendId, pageNum + 1, limit);

        if (res.success) {
          if (res.messages.length === 0) {
            setHasMore(false);
            return;
          }

          if (pageNum === 0) {
            setMessages(res.messages);
            setTimeout(() => scrollToBottom(chatBoxRef.current, false), 0);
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
          toast.error("Failed to load messages");
        }
      } catch {
        toast.error("Failed to load messages");
      } finally {
        setLoading(false);
      }
    },
    [friendId, limit, loading]
  );

  // Scroll handling (infinite scroll)
  const handleScroll = useCallback(() => {
    if (scrollTimeoutRef.current) clearTimeout(scrollTimeoutRef.current);
    scrollTimeoutRef.current = setTimeout(() => {
      if (!chatBoxRef.current || loading || !hasMore) return;
      if (chatBoxRef.current.scrollTop <= 50) {
        const prevHeight = chatBoxRef.current.scrollHeight;
        setPage((currentPage) => {
          const newPage = currentPage + 1;
          loadMessages(newPage, prevHeight);
          return newPage;
        });
      }
    }, 150);
  }, [loading, hasMore, loadMessages]);

  // Copy message text
  const copyMessage = async (content) => {
    if (!content) return toast.error("No message to copy");
    const success = await copyToClipboard(content);
    if (success) toast.success("Copied");
    else toast.error("Failed to copy");
    setDropdownId(null);
  };

  // Delete message
  const deleteMsg = async (messageId) => {
    try {
      const success = await deleteMessage(messageId);
      if (success) {
        setMessages((prev) => prev.filter((msg) => msg._id !== messageId));
        toast.success("Deleted");
      } else {
        toast.error("Failed to delete");
      }
    } catch {
      toast.error("Failed to delete");
    }
  };

  // Send message (optimistic UI + queue removal on fail)
  const sendMessage = () => {
    if (!newMessage.trim() && !sendImage) return;

    if (userData.blockedUsers.includes(friendId)) {
      toast.error("You have blocked this user");
      return;
    }

    const optimistic = {
      _id: `temp-${Date.now()}`,
      content: newMessage.trim(),
      image: sendImage ? createFilePreview(sendImage) : null,
      sender: userId,
      receiver: friendId,
      createdAt: new Date().toISOString(),
      status: "sent",
    };

    setMessages((prev) => [...prev, optimistic]);
    setUi((u) => ({ ...u, newMessage: "", sendImage: null, sending: true }));
    setTimeout(() => scrollToBottom(chatBoxRef.current, true), 100);

    sendMessageApi({ receiverId: friendId, content: optimistic.content, image: sendImage })
      .then((data) => {
        setMessages((prev) =>
          prev.map((msg) =>
            msg._id === optimistic._id
              ? { ...data.message, status: "sent" }
              : msg
          )
        );
      })
      .catch(() => {
        toast.error("Send failed");
        setMessages((prev) => prev.filter((msg) => msg._id !== optimistic._id));
      })
      .finally(() => setSending(false));
  };

  // Socket listeners
  useEffect(() => {
    socket.on("newMessage", (msg) => {
      // Backend emits sender/receiver; fall back to senderId/receiverId for safety
      const sender = String(msg.sender || msg.senderId || "");
      const receiver = String(msg.receiver || msg.receiverId || "");

      // Ignore echoes of our own sent messages
      if (sender === String(userId)) return;

      if (sender === String(friendId) && receiver === String(userId)) {
        setMessages((prev) => {
          if (prev.find((m) => m._id === msg._id)) return prev;
          return [...prev, msg];
        });
        setTimeout(() => scrollToBottom(chatBoxRef.current, true), 100);
      }
    });
    return () => socket.off("newMessage");
  }, [friendId, userId]);

  // Deleted message socket
  useEffect(() => {
    socket.on("messageDeleted", (messageId) =>
      setMessages((prev) => prev.filter((msg) => msg._id !== messageId.messageId))
    );
    return () => socket.off("messageDeleted");
  }, []);

  // Chat clear
  useEffect(() => {
    const handleClear = (data) => {
      if (
        (data.userId === userId && data.friendId === friendId) ||
        (data.userId === friendId && data.friendId === userId)
      ) {
        setMessages([]);
      }
    };

    socket.on("chatCleared", handleClear);
    return () => socket.off("chatCleared", handleClear);
  }, [friendId, userId]);

  // Initial load
  useEffect(() => {
    setMessages([]);
    setUi((u) => ({ ...u, page: 0, hasMore: true }));
    loadMessages(0);
    if (friendId) {
      socket.emit("joinChatRoom", { myId: userId, friendId });
    } 
  }, [friendId]);

  // Mark read
  useEffect(() => {
    if (friendId && userId) {
      markAsRead(friendId).catch((err) =>
        console.error("Error marking as read:", err)
      );
    }
  }, [friendId, userId]);

  return {
    messages,
    newMessage,
    setNewMessage,
    sendMessage,
    deleteMsg,
    copyMessage,
    dropdownId,
    setDropdownId,
    sendImage,
    setSendImage,
    chatBoxRef,
    handleScroll,
    loading,
    hasMore,
    sending,
    userId,
  };
}


