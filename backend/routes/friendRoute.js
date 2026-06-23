import express from "express";
import {
  getFriends,
  AddFriend,
  deleteFriend,
  getAllRequests,
  acceptRequest,
  rejectRequest,
  cancelRequest,
} from "../controllers/friendController.js";
import { userAuth } from "../middleware/userAuth.js";

const FriendRouter = express.Router();

FriendRouter.get("/", userAuth, getFriends);
FriendRouter.post("/add", userAuth, AddFriend);
FriendRouter.delete("/remove", userAuth, deleteFriend);

FriendRouter.get("/requests", userAuth, getAllRequests);
FriendRouter.post("/accept", userAuth, acceptRequest);
FriendRouter.post("/reject", userAuth, rejectRequest);
FriendRouter.post("/cancel", userAuth, cancelRequest);

export default FriendRouter;