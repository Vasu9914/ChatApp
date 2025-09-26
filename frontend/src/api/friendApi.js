import axiosInstance from "./axiosInstance";

export const getFriends = async () => {
  const res = await axiosInstance.get("/api/user/getFriends");
  return res.data.friends || [];
};

export const addFriend = async (email) => {
  const res = await axiosInstance.post("/api/user/addFriend", { email });
  return res.data;
};

export const deleteFriend = async (friendId) => {
  const res = await axiosInstance.delete("/api/user/deleteFriend", {
    data: { friendId },
  });
  return res.data;
};

export const blockFriend = async (friendId) => {
  const res = await axiosInstance.post("/api/user/blockUser", { friendId });
  return res.data;
};

export const unblockFriend = async (friendId) => {
  const res = await axiosInstance.post("/api/user/unblockUser", { friendId });
  return res.data;
};

export const getOnlineStatus = async (friendId) => {
  const res = await axiosInstance.post(`/api/user/getOnlineStatus`, {
    friendId,
  });
  return res.data;
};

export const sendRequest = async (friendId) => {
  const res = await axiosInstance.post("/api/user/sendRequest", { friendId });
  return res.data;
}

