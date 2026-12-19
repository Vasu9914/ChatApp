import express from "express";
import {
    resetPassword,
    sendResetLink
} from "../controllers/otpController.js";

const otpRouter = express.Router();

// Route to request a password reset link
otpRouter.post("/forgot-password", sendResetLink);
// Route to reset password
otpRouter.post("/reset-password", resetPassword);

export default otpRouter;
