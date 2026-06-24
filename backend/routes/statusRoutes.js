import express from "express";
import { getOnlineStatus } from "../controllers/statusController.js";
import { userAuth } from "../middleware/userAuth.js";

const StatusRoutes = express.Router();


StatusRoutes.post("/check", userAuth, getOnlineStatus);

export default StatusRoutes;