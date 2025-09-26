import express from "express";
import {
  Login,
  SignUp,
  getFriends,
  AddFriend,
  getUserData,
  changeOnlineStatus,
  deleteFriend,
  UpdateProfile,
  getOnlineStatus,
  getBlockedUsers,
  blockUser,
  unblockUser,
  sendRequest
} from "../controllers/UserController.js";
import { userAuth } from "../middleware/userAuth.js";
import upload from "../middleware/multer.js";

const userRouter = express.Router();
// User routes
userRouter.post("/signup", SignUp);
userRouter.post("/login", Login);
userRouter.get("/getFriends", userAuth, getFriends);
userRouter.get("/getUserData", userAuth, getUserData);
userRouter.post("/getOnlineStatus", userAuth, getOnlineStatus);
userRouter.post("/addFriend", userAuth, AddFriend);
userRouter.post("/changeOnlineStatus", userAuth, changeOnlineStatus);
userRouter.delete("/deleteFriend", userAuth, deleteFriend);
userRouter.put(
  "/updateprofile",
  userAuth,
  upload.single("profileImage"),
  UpdateProfile
);
userRouter.post("/sendRequest", userAuth, sendRequest);

userRouter.get("/blockedUsers", userAuth, getBlockedUsers);
userRouter.post("/blockUser", userAuth, blockUser);
userRouter.post("/unblockUser", userAuth, unblockUser);

export default userRouter;
