import axiosInstance from "./axiosInstance";

export const changeOnlineStatus = async (isOnline) => {
  const response = await axiosInstance.post("/api/status/online", { isOnline });
  return response.data;
};

export const getOnlineStatus = async (friendId) => {
  const response = await axiosInstance.post("/api/status/check", { friendId });
  return response.data;
};

export const statusAPI = {
  changeOnlineStatus,
  getOnlineStatus,
};