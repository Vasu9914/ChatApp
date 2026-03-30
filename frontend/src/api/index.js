import { authAPI } from "./authApi.js";
import { friendAPI } from "./friendApi.js";
import { messageAPI } from "./messagesApi.js";

export default {
    auth: authAPI,
    friend: friendAPI,
    user: friendAPI,
    message: messageAPI,
};