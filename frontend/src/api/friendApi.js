import axiosInstance from "./axiosInstance";
import { API_ENDPOINTS } from "../utils/constants";
import { toast } from "react-toastify";




export const getFriends = async () => {
  const res = await axiosInstance.get("/api/friends");
  return res.data.friends || [];
};

export const addFriend = async (email) => {
  const res = await axiosInstance.post("/api/friends/add", { email });
  return res.data;
};

export const deleteFriend = async (friendId) => {
  const res = await axiosInstance.delete("/api/friends/remove", {
    data: { friendId },
  });
  toast.success(res.data.message);
  return res.data;
};

export const blockFriend = async (friendId) => {
  const res = await axiosInstance.post("/api/block", { friendId });
  toast.success(res.data.message);
  return res.data;
};

export const unblockFriend = async (friendId) => {
  const res = await axiosInstance.delete("/api/block", {
    data: { friendId },
  });
  toast.success(res.data.message);
  return res.data;
};

export const getOnlineStatus = async (friendId) => {
  const res = await axiosInstance.post(`/api/status/check`, {
    friendId,
  });
  return res.data;
};

export const FriendRequestResponse =  async (friendId, action) => {
  const endpoint = action === 'accept' ? '/api/friends/accept' : '/api/friends/reject';
  const res = await axiosInstance.post(endpoint, { friendId });
  return res.data;
}
export const getAllRequests = async () => {
  const res = await axiosInstance.get("/api/friends/requests");
  return res.data || [];
}

export const cancelRequest = async (friendId) => {
  const res = await axiosInstance.post('/api/friends/cancel', { friendId });
  return res.data;
}

export const getUserList = async ({ email } = {}) => {
  const query = (email || "").trim();

  if (query.length < 2) {
    return [];
  }

  const res = await axiosInstance.get(API_ENDPOINTS.USERS.USER_LIST, {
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
  cancelRequest,
  getUserList,
};