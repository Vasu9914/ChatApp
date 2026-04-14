import axiosInstance from "./axiosInstance";
import { API_ENDPOINTS } from "../utils/constants";
import { toast } from "react-toastify";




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
  toast.success(res.data.message);
  return res.data;
};

export const unblockFriend = async (friendId) => {
  const res = await axiosInstance.post("/api/user/unblockUser", { friendId });
  toast.success(res.data.message);
  return res.data;
};

export const getOnlineStatus = async (friendId) => {
  const res = await axiosInstance.post(`/api/user/getOnlineStatus`, {
    friendId,
  });
  return res.data;
};

export const FriendRequestResponse =  async (friendId, action) => {
  const endpoint = action === 'accept' ? '/api/user/acceptRequest' : '/api/user/rejectRequest';
  const res = await axiosInstance.post(endpoint, { friendId });
  return res.data;
}
export const getAllRequests = async () => {
  const res = await axiosInstance.get("/api/user/allRequests");
  return res.data || [];
}

export const getUserList = async ({ email } = {}) => {
  const query = (email || "").trim();

  if (query.length < 2) {
    return [];
  }

  const res = await axiosInstance.get(API_ENDPOINTS.USER.USER_LIST, {
    params: { email: query },
  });

  return res.data?.users || [];
};


export const friendAPI = {
  getFriends,
  addFriend,
  deleteFriend,
  blockFriend,
  unblockFriend,
  getOnlineStatus,
  FriendRequestResponse,
  getAllRequests,
  getUserList,
};