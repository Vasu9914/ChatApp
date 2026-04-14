import userModel from "../models/userModel.js";
import OTP from "../models/otpModel.js";
import { sendOtpEmail } from "../services/emailService.js";
import asyncHandler from "../utils/asyncHandler.js";
import { SOCKET_EVENTS } from "../constants/socketEvents.js";
import jwt from "jsonwebtoken";

const storeOTP = asyncHandler(async (req, res) => {
  const { email } = req.body;

  // Check if user exists
  const user = await userModel.findOne({ email });
  if (!user) {
    return res.status(404).json({ success: false, message: "User not found" });
  }

  // Generate 6-digit OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  // Save OTP in DB (remove old OTPs for this email first)
  await OTP.deleteMany({ email });
  const otpDoc = new OTP({ email, otp });
  await otpDoc.save();
  console.log("OTP stored in database:", otp);
  // Send OTP email
  await sendOtpEmail(email, otp);
  console.log("OTP sent to email:", email);
  return res.json({ success: true, message: "OTP sent to your email" });
});

const verifyOTP = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp)
    return res.status(400).json({ message: "Email and OTP required" });

  // Find OTP in DB
  const otpDoc = await OTP.findOne({ email, otp });
  if (!otpDoc) return res.status(400).json({ message: "Invalid OTP" });

  const isExpired = Date.now() - otpDoc.createdAt.getTime() > 10 * 60 * 1000;
  if (isExpired) {
    await OTP.deleteOne({ _id: otpDoc._id }); // Remove expired OTP
    return res.status(400).json({ message: "OTP expired" });
  }

  // OTP is valid
  await OTP.deleteMany({ email });

  const resetToken = jwt.sign(
    {
      email,
      purpose: "password-reset",
    },
    process.env.JWT_SECRET,
    { expiresIn: "10m" }
  );

  return res.json({
    success: true,
    message: "OTP verified successfully",
    resetToken,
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
      message: "Reset session expired. Please verify your OTP again.",
    });
  }

  if (tokenPayload?.purpose !== "password-reset" || !tokenPayload?.email) {
    return res.status(401).json({
      success: false,
      message: "Invalid reset session. Please verify your OTP again.",
    });
  }

  const email = tokenPayload.email;

  const user = await userModel.findOne({ email });

  if (!user) {
    return res.status(404).json({ success: false, message: "User not found" });
  }

  // store the new password  simple
  user.password = newPassword;
  user.tokenVersion += 1; // Invalidate existing tokens
  await user.save();

  io.to(user._id.toString()).emit(SOCKET_EVENTS.PASSWORD_RESET, {
    message: "Your password has been reset successfully",
    userId: user._id,
    email: user.email,
  });
  io.to(user._id.toString()).emit(SOCKET_EVENTS.FORCE_LOGOUT, {
    message: "You have been logged out due to password reset",
  });

  console.log("Password reset successfully for email:", email);
  return res.json({
    success: true,
    message: "Password reset successfully",
  });
});

export { storeOTP, verifyOTP, resetPassword };
