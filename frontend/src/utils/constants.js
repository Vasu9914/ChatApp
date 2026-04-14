// utils/constants.js

// API Endpoints
export const API_ENDPOINTS = {
  USER: {
    SIGNUP: "/api/user/signup",
    LOGIN: "/api/user/login",
    GET_USER_DATA: "/api/user/getUserData",
    USER_LIST: "/api/user/userList",
    UPDATE_PROFILE: "/api/user/updateprofile",
    GET_FRIENDS: "/api/user/getFriends",
    ADD_FRIEND: "/api/user/addFriend",
    DELETE_FRIEND: "/api/user/deleteFriend",
    CHANGE_ONLINE_STATUS: "/api/user/changeOnlineStatus",
  },
  MESSAGES: {
    GET_MESSAGES: "/api/messages",
    SEND_MESSAGE: "/api/messages/sendmessage",
    DELETE_MESSAGE: "/api/messages/deletemessage",
    EDIT_MESSAGE: "/api/messages/editmessage",
    MARK_AS_READ: "/api/messages/markasread",
    CLEAR_CHAT: "/api/messages/clearchat",
  },
  OTP: {
    FORGOT_PASSWORD: "/api/otp/forgot-password",
    VERIFY_OTP: "/api/otp/verify-otp",
    RESET_PASSWORD: "/api/otp/reset-password",
  },
};

// Route Paths
export const ROUTES = {
  HOME: "/",
  LOGIN: "/login",
  SIGNUP: "/signup",
  DASHBOARD: "/dashboard",
  PROFILE: "/profile",
  FORGOT_PASSWORD: "/forgot-password",
  VERIFY_OTP: "/verify-otp",
  RESET_PASSWORD: "/reset-password",
};

// Public routes that don't require authentication
export const PUBLIC_ROUTES = [
  ROUTES.HOME,
  ROUTES.LOGIN,
  ROUTES.SIGNUP,
  ROUTES.FORGOT_PASSWORD,
  ROUTES.VERIFY_OTP,
  ROUTES.RESET_PASSWORD,
];

// UI Constants
export const UI_CONSTANTS = {
  MAX_FILE_SIZE_MB: 10,
  MAX_PROFILE_IMAGE_SIZE_MB: 5,
  OTP_LENGTH: 6,
  OTP_EXPIRY_MINUTES: 5,
  MESSAGE_LIMIT_PER_PAGE: 12,
  TOAST_DURATION: 3000,
};

// Socket Events
export const SOCKET_EVENTS = {
  CONNECT: "connect",
  DISCONNECT: "disconnect",
  JOIN_ROOM: "joinRoom",
  LEAVE_ROOM: "leaveUserRoom",
  JOIN_CHAT_ROOM: "joinChatRoom",
  LEAVE_CHAT_ROOM: "LeaveChatRoom",
  STATUS_CHANGED: "statusChanged",
  NEW_MESSAGE: "newMessage",
  UPDATE_LAST_MESSAGE: "updatelastmessage",
  MESSAGE_DELETED: "messageDeleted",
  FRIEND_DELETED: "friendDeleted",
  FRIEND_REQUEST_RECEIVED: "friendRequestReceived",
  FRIEND_REQUEST_SENT: "friendRequestSent",
  FRIEND_REQUEST_ACCEPTED: "friendRequestAccepted",
  FRIEND_REQUEST_REJECTED: "friendRequestRejected",
  USER_BLOCKED: "userBlocked",
  USER_UNBLOCKED: "userUnblocked",
  PASSWORD_RESET: "passwordReset",
  FORCE_LOGOUT: "forceLogout",
  CHAT_CLEARED: "chatCleared",
  MESSAGES_READ: "messagesRead",
};

// Error Messages
export const ERROR_MESSAGES = {
  REQUIRED_FIELD: "This field is required",
  INVALID_EMAIL: "Please enter a valid email address",
  PASSWORD_TOO_SHORT: "Password must be at least 8 characters long",
  PASSWORDS_DONT_MATCH: "Passwords do not match",
  FILE_TOO_LARGE: "File size is too large",
  INVALID_FILE_TYPE: "Please select a valid file type",
  NETWORK_ERROR: "Network error. Please check your connection",
  UNAUTHORIZED: "Your session has expired. Please log in again",
  INVALID_OTP: "Please enter a valid 6-digit OTP",
};

// Success Messages
export const SUCCESS_MESSAGES = {
  LOGIN_SUCCESS: "Login successful",
  SIGNUP_SUCCESS: "Account created successfully",
  PROFILE_UPDATED: "Profile updated successfully",
  FRIEND_ADDED: "Friend added successfully",
  FRIEND_DELETED: "Friend removed successfully",
  MESSAGE_SENT: "Message sent",
  MESSAGE_DELETED: "Message deleted",
  OTP_SENT: "OTP sent to your email",
  OTP_VERIFIED: "OTP verified successfully",
  PASSWORD_RESET: "Password reset successfully",
};
