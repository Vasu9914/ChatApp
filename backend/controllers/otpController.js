import userModel from "../models/userModel.js";
import OTP from "../models/otpModel.js";
import { sendOtpEmail } from "../services/emailService.js";

async function storeOTP(req, res) {
  try {
    const { email } = req.body;

    // Check if user exists
    const user = await userModel.findOne({ email });
    if (!user) {
      return res.json({ success: false, message: "User not found" });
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
  } catch (error) {
    console.error(error);
    return res.json({ success: false, message: "Failed to send OTP" });
  }
}
async function verifyOTP(req, res) {
  try {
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
    return res.json({ success: true, message: "OTP verified successfully" });
  } catch (error) {
    console.error(error);
    return res.json({ success: false, message: "Failed to verify OTP" });
  }
}
const resetPassword = async (req, res) => {
  try {
    const io = req.app.get("io");
    const { email, newPassword } = req.body;

    if (!email || !newPassword) {
      return res.json({
        success: false,
        message: "Email and new password are required",
      });
    }

    const user = await userModel.findOne({ email });

    if (!user) {
      return res.json({ success: false, message: "User not found" });
    }

    // store the new password  simple
    user.password = newPassword;
    user.tokenVersion += 1; // Invalidate existing tokens
    await user.save();

    io.to(user._id.toString()).emit("passwordReset", {
      message: "Your password has been reset successfully",
      userId: user._id,
      email: user.email,
    });
    io.to(user._id.toString()).emit("forceLogout", {
      message: "You have been logged out due to password reset",
    });

    console.log("Password reset successfully for email:", email);
    return res.json({
      success: true,
      message: "Password reset successfully",
    });
  } catch (error) {
    console.error("Error resetting password:", error);
    return res.json({ success: false, message: "Failed to reset password" });
  }
};

export { storeOTP, verifyOTP, resetPassword };
