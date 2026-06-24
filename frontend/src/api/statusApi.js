import axiosInstance from "./axiosInstance";


export const getOnlineStatus = async (friendId) => {
  const response = await axiosInstance.post("/api/status/check", { friendId });
  return response.data;
};

export const statusAPI = {
  getOnlineStatus,
};