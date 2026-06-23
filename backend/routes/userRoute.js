import express from "express";
import {
  getUserData,
  UpdateProfile,
  getUserList
} from "../controllers/userController.js";
import { userAuth } from "../middleware/userAuth.js";
import upload from "../middleware/multer.js";

const userRouter = express.Router();
userRouter.get("/getUserData", userAuth, getUserData);
userRouter.get("/userList", userAuth, getUserList);
userRouter.put(
  "/updateprofile",
  userAuth,
  upload.single("profileImage"),
  UpdateProfile
);

export default userRouter;
