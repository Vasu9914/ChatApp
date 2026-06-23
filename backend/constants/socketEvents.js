export const SOCKET_EVENTS = {
  JOIN_CHAT_ROOM: "joinChatRoom",
  LEAVE_CHAT_ROOM: "LeaveChatRoom",
  JOIN_ROOM: "joinRoom",
  LEAVE_ROOM: "leaveUserRoom",

  STATUS_CHANGED: "statusChanged",
  NEW_MESSAGE: "newMessage",
  UPDATE_LAST_MESSAGE: "updatelastmessage",
  MESSAGES_READ: "messagesRead",
  MESSAGE_DELETED: "messageDeleted",

  FRIEND_DELETED: "friendDeleted",
  FRIEND_ADDED: "friendAdded",
  FRIEND_REQUEST_RECEIVED: "friendRequestReceived",
  FRIEND_REQUEST_SENT: "friendRequestSent",
  FRIEND_REQUEST_ACCEPTED: "friendRequestAccepted",
  FRIEND_REQUEST_REJECTED: "friendRequestRejected",
  FRIEND_REQUEST_CANCELLED: "friendRequestCancelled",
  NEW_FRIEND_ADDED: "newFriendAdded",

  USER_BLOCKED: "userBlocked",
  USER_BLOCKED_SUCCESS: "userBlockedSuccess",
  USER_UNBLOCKED: "userUnblocked",
  USER_UNBLOCKED_SUCCESS: "userUnblockedSuccess",

  PASSWORD_RESET: "passwordReset",
  FORCE_LOGOUT: "forceLogout",
};

export default SOCKET_EVENTS;