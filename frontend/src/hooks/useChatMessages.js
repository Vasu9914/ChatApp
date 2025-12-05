import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import { deleteMessage, getMessages } from "../api/messagesApi.js";
import { useMarkAsRead } from "./useMarkAsRead.js";
import { useSendMessage } from "./useSendMessage.js";
import socket from "../services/socket.js";
import { UserContext } from "../contexts/UserContext.jsx";
import {
  copyToClipboard,
  scrollToBottom,
  createFilePreview,
} from "../utils/helpers.js";

export default function useChatMessages(friendId, userId) {


  
  const { userData } = useContext(UserContext);

  const [messages, setMessages] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [newMessage, setNewMessage] = useState("");
  const [dropdownId, setDropdownId] = useState(null);
  const [sendImage, setSendImage] = useState(null);

  const sendMessageMutation = useSendMessage();
  const markAsReadMutation = useMarkAsRead();
  const chatBoxRef = useRef(null);
  const scrollTimeoutRef = useRef(null);
  const limit = 12;

  // Load messages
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

  // Scroll handling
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

  // Copy message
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

  // Send message
  const sendMessage = () => {

    

    if (newMessage.trim() || sendImage) {


      console.log("userData in sendMessage:", userData);
      if(userData.blockedUsers.includes(friendId)) {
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
        status: "sending",
      };

      setMessages((prev) => [...prev, optimistic]);
      setNewMessage("");
      setSendImage(null);
      setTimeout(() => scrollToBottom(chatBoxRef.current, true), 100);

      sendMessageMutation.mutate(
        { receiverId: friendId, content: optimistic.content, image: sendImage },
        {
          onSuccess: (data) => {
            setMessages((prev) =>
              prev.map((msg) =>
                msg._id === optimistic._id
                  ? { ...data.message, status: "sent" }
                  : msg
              )
            );
          },
          onError: () => {
            
            setMessages((prev) =>
              prev.map((msg) =>
                msg._id === optimistic._id
                  ? {}
                  : msg
              )
            );
            toast.error("Send failed");
          },
        }
      );
    }
  };

  // Socket listeners
  useEffect(() => {
    socket.on("newMessage", (msg) => {
      const senderId = msg.senderId || msg.sender;
      const receiverId = msg.receiverId || msg.receiver;
      if (senderId === userId) return;
      if (senderId === friendId && receiverId === userId) {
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

      // console.log("handleClear data:", data);
      if (
        (data.userId === userId && data.friendId === friendId) ||
        (data.userId === friendId && data.friendId === userId)
      ) {
        setMessages([]);
        toast.success("Chat cleared");
      }
    };
    socket.on("chatCleared", handleClear);
    return () => socket.off("chatCleared", handleClear);
  }, [friendId, userId]);

  // Initial load
  useEffect(() => {
    setMessages([]);
    setPage(0);
    setHasMore(true);
    loadMessages(0);
    if (friendId) {
      socket.emit("joinChatRoom", { myId: userId, friendId });
    } 
  }, [friendId]);

  // Mark read
  useEffect(() => {
    if (friendId && userId) {
      markAsReadMutation.mutate(friendId);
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
    sendMessageMutation,
    userId,
  };
}


