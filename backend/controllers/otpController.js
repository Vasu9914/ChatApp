import userModel from "../models/userModel.js";
import { sendPasswordResetEmail } from "../services/emailService.js";
import asyncHandler from "../utils/asyncHandler.js";
import { SOCKET_EVENTS } from "../constants/socketEvents.js";
import jwt from "jsonwebtoken";

const sendResetLink = asyncHandler(async (req, res) => {
  const email = req.body?.email?.trim().toLowerCase();

  if (!email) {
    return res.status(400).json({ success: false, message: "Email is required" });
  }

  const user = await userModel.findOne({ email });
  if (!user) {
    return res.status(404).json({ success: false, message: "User not found" });
  }

  const resetToken = jwt.sign(
    {
      email,
      purpose: "password-reset",
    },
    process.env.JWT_SECRET,
    { expiresIn: "10m" }
  );

  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
  const resetLink = `${frontendUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;

  await sendPasswordResetEmail(email, resetLink);

  return res.json({
    success: true,
    message: "Password reset link sent to your email",
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const io = req.app.get("io");
  const { resetToken, newPassword } = req.body;

  if (!resetToken || !newPassword) {
    return res.status(400).json({
      success: false,
      message: "Reset token and new password are required",
    });
  }

  let tokenPayload;

  try {
    tokenPayload = jwt.verify(resetToken, process.env.JWT_SECRET);
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Reset link expired. Please request a new one.",
    });
  }

  if (tokenPayload?.purpose !== "password-reset" || !tokenPayload?.email) {
    return res.status(401).json({
      success: false,
      message: "Invalid reset link. Please request a new one.",
    });
  }

  const email = tokenPayload.email;

  const user = await userModel.findOneAndUpdate(
    { email },
    { password: newPassword, $inc: { tokenVersion: 1 } },
    { new: true }
  );

  if (!user) {
    return res.status(404).json({ success: false, message: "User not found" });
  }


  io.to(user._id.toString()).emit(SOCKET_EVENTS.PASSWORD_RESET, {
    message: "Your password has been reset successfully",
    userId: user._id,
    email: user.email,
  });

  console.log("Password reset successfully for email:", email);
  return res.json({
    success: true,
    message: "Password reset successfully",
  });
});

export { sendResetLink, resetPassword };
