import axiosInstance from "./axiosInstance";

//  Get all messages with a friend
export const getMessages = async (friendId, page = 0, limit = 20) => {
  const res = await axiosInstance.get(`/api/messages/${friendId}`, {
    params: { page, limit }, 
  });
  
  console.log("getMessages response:", res.data);

  return res.data; 
};

//  Send a message (text + optional image)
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
  return res.data; 
};

// Delete a message
export const deleteMessage = async (messageId) => {
  const res = await axiosInstance.delete("/api/messages/deletemessage", {
    data: { messageId }, 
  });
  return res.data.success; 
};

//  Edit a message
export const editMessage = async (messageId, content) => {
  const res = await axiosInstance.put("/api/messages/editmessage", {
    messageId,
    content,
  });
  return res.data;
};


export const markAsRead = async (friendId) => {
  const res = await axiosInstance.put("/api/messages/markasread", {
    friendId,
  });
  return res.data;
};


export const clearChat = async (friendId) => {
  const res = await axiosInstance.delete("/api/messages/clearchat", {
    data: { friendId },
  });
  return res.data;
};


export const getLastMessage = async () => {
  const res = await axiosInstance.post(`/api/messages/lastmessage`, {  });
  return res.data;
};


export const messageAPI = {
  getMessages,
  sendMessage,
  deleteMessage,
  editMessage,
  markAsRead,
  clearChat,
  getLastMessage,
};