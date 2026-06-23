import express from "express";
import { changeOnlineStatus, getOnlineStatus } from "../controllers/statusController.js";
import { userAuth } from "../middleware/userAuth.js";

const StatusRoutes = express.Router();


StatusRoutes.post("/online", userAuth, changeOnlineStatus);
StatusRoutes.post("/check", userAuth, getOnlineStatus);

export default StatusRoutes;