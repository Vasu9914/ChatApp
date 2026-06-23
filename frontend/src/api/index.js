import { authAPI } from "./authApi.js";
import { friendAPI } from "./friendApi.js";
import { userAPI } from "./userApi.js";
import { blockAPI } from "./blockApi.js";
import { statusAPI } from "./statusApi.js";
import { messageAPI } from "./messagesApi.js";

export default {
    auth: authAPI,
    friend: friendAPI,
    user: userAPI,
    block: blockAPI,
    status: statusAPI,
    message: messageAPI,
};