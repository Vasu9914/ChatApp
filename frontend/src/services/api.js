// services/api.js
import axios from "axios";
import { API_ENDPOINTS } from "../utils/constants";

/**
 * Creates an axios instance with base configuration
 */
const createApiClient = (baseURL, token = null) => {
  const client = axios.create({
    baseURL,
    headers: {
      "Content-Type": "application/json",
      ...(token && { token }),
    },
  });

  return client;
};

/**
 * Authentication API calls
 */
export const authAPI = {
  signup: (baseURL, userData) => {
    const client = createApiClient(baseURL);
    return client.post(API_ENDPOINTS.USER.SIGNUP, userData);
  },

  login: (baseURL, credentials) => {
    const client = createApiClient(baseURL);
    return client.post(API_ENDPOINTS.USER.LOGIN, credentials);
  },

  getUserData: (baseURL, token) => {
    const client = createApiClient(baseURL, token);
    return client.get(API_ENDPOINTS.USER.GET_USER_DATA);
  },

  updateProfile: (baseURL, token, formData) => {
    const client = createApiClient(baseURL, token);
    // Override content type for file uploads
    client.defaults.headers["Content-Type"] = "multipart/form-data";
    return client.put(API_ENDPOINTS.USER.UPDATE_PROFILE, formData);
  },
};

/**
 * Friends API calls
 */
export const friendsAPI = {
  getFriends: (baseURL, token) => {
    const client = createApiClient(baseURL, token);
    return client.get(API_ENDPOINTS.USER.GET_FRIENDS);
  },

  addFriend: (baseURL, token, email) => {
    const client = createApiClient(baseURL, token);
    return client.post(API_ENDPOINTS.USER.ADD_FRIEND, { email });
  },

  deleteFriend: (baseURL, token, friendId) => {
    const client = createApiClient(baseURL, token);
    return client.delete(API_ENDPOINTS.USER.DELETE_FRIEND, {
      data: { friendId },
    });
  },
};

/**
 * Messages API calls
 */
export const messagesAPI = {
  getMessages: (baseURL, token, friendId, page = 1, limit = 20) => {
    const client = createApiClient(baseURL, token);
    return client.get(
      `${API_ENDPOINTS.MESSAGES.GET_MESSAGES}/${friendId}?page=${page}&limit=${limit}`
    );
  },

  sendMessage: (baseURL, token, messageData) => {
    const client = createApiClient(baseURL, token);

    // Handle file uploads
    if (messageData instanceof FormData) {
      client.defaults.headers["Content-Type"] = "multipart/form-data";
    }

    return client.post(API_ENDPOINTS.MESSAGES.SEND_MESSAGE, messageData);
  },

  deleteMessage: (baseURL, token, messageId) => {
    const client = createApiClient(baseURL, token);
    return client.delete(API_ENDPOINTS.MESSAGES.DELETE_MESSAGE, {
      data: { messageId },
    });
  },

  editMessage: (baseURL, token, messageId, content) => {
    const client = createApiClient(baseURL, token);
    return client.put(API_ENDPOINTS.MESSAGES.EDIT_MESSAGE, {
      messageId,
      content,
    });
  },

  markAsRead: (baseURL, token, friendId) => {
    const client = createApiClient(baseURL, token);
    return client.put(API_ENDPOINTS.MESSAGES.MARK_AS_READ, { friendId });
  },

  clearChat: (baseURL, token, friendId) => {
    const client = createApiClient(baseURL, token);
    return client.delete(API_ENDPOINTS.MESSAGES.CLEAR_CHAT, {
      data: { friendId },
    });
  },
};

/**
 * OTP/Password Reset API calls
 */
export const otpAPI = {
  forgotPassword: (baseURL, email) => {
    const client = createApiClient(baseURL);
    return client.post(API_ENDPOINTS.OTP.FORGOT_PASSWORD, { email });
  },

  verifyOTP: (baseURL, email, otp) => {
    const client = createApiClient(baseURL);
    return client.post(API_ENDPOINTS.OTP.VERIFY_OTP, { email, otp });
  },

  resetPassword: (baseURL, email, newPassword) => {
    const client = createApiClient(baseURL);
    return client.post(API_ENDPOINTS.OTP.RESET_PASSWORD, {
      email,
      newPassword,
    });
  },
};
