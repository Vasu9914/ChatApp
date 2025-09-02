import axiosInstance from "./axiosInstance";

// ✅ Get all messages with a friend
export const getMessages = async (friendId, page = 0, limit = 20) => {
  const res = await axiosInstance.get(`/api/messages/${friendId}`, {
    params: { page, limit }, // optional pagination
  });
  return res.data; // Return full response with success and messages
};

// ✅ Send a message (text + optional image)
export const sendMessage = async ({ receiverId, content, image }) => {
  const formData = new FormData();
  formData.append("receiverId", receiverId);
  formData.append("content", content);
  if (image) {
    formData.append("image", image);
  }

  const res = await axiosInstance.post("/api/messages/sendmessage", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data; // Return full response data, not just message
};

// ✅ Delete a message
export const deleteMessage = async (messageId) => {
  const res = await axiosInstance.delete("/api/messages/deletemessage", {
    data: { messageId }, // axios delete needs "data"
  });
  return res.data.success; // return true/false instead of raw object
};

// ✅ Edit a message
export const editMessage = async (messageId, content) => {
  const res = await axiosInstance.put("/api/messages/editmessage", {
    messageId,
    content,
  });
  return res.data;
};

// ✅ Mark messages as read
export const markAsRead = async (friendId) => {
  const res = await axiosInstance.put("/api/messages/markasread", {
    friendId,
  });
  return res.data;
};

// ✅ Clear chat with a friend
export const clearChat = async (friendId) => {
  const res = await axiosInstance.delete("/api/messages/clearchat", {
    data: { friendId },
  });
  return res.data;
};


export const getLastMessage = async (friendId) => {
  const res = await axiosInstance.post(`/api/messages/lastmessage`, {
    friendId,
  });
  return res.data;
};