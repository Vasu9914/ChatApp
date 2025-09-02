import express from "express";
import {
  clearChat,
  deleteMessage,
  editMessage,
  getLastMessage,
  getMessages,
  markMessagesAsRead,
  sendMessage
} from "../controllers/MessageController.js";
import upload from "../middleware/multer.js";
import { userAuth } from "../middleware/userAuth.js";

const messageRouter = express.Router();

// Message routes
messageRouter.get("/:friendId", userAuth, getMessages);
messageRouter.post(
  "/sendmessage",
  userAuth,
  upload.single("image"),
  sendMessage
);
messageRouter.delete("/deletemessage", userAuth, deleteMessage);
messageRouter.put("/editmessage", userAuth, editMessage);
messageRouter.put("/markasread", userAuth, markMessagesAsRead);
messageRouter.delete("/clearchat", userAuth, clearChat);
messageRouter.post("/lastmessage", userAuth, getLastMessage);


export default messageRouter;
