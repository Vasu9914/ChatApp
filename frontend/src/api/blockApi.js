import axiosInstance from "./axiosInstance";
import { toast } from "react-toastify";

export const getBlockedUsers = async () => {
  const response = await axiosInstance.get("/api/block");
  return response.data;
};

export const blockUser = async (friendId) => {
  const response = await axiosInstance.post("/api/block", { friendId });
  toast.success(response.data.message);
  return response.data;
};

export const unblockUser = async (friendId) => {
  const response = await axiosInstance.delete("/api/block", {
    data: { friendId },
  });
  toast.success(response.data.message);
  return response.data;
};

export const blockAPI = {
  getBlockedUsers,
  blockUser,
  unblockUser,
};