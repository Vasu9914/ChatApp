import express from "express";
import { getBlockedUsers, blockUser, unblockUser } from "../controllers/blockController.js";
import { userAuth } from "../middleware/userAuth.js";

const BlockRouter = express.Router();

BlockRouter.get("/", userAuth, getBlockedUsers);
BlockRouter.post("/", userAuth, blockUser);
BlockRouter.delete("/", userAuth, unblockUser);

export default BlockRouter;