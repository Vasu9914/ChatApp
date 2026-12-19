import mongoose from "mongoose";

const otpSchema = new mongoose.Schema({
  email: { type: String, required: true },
  otp: { type: String, required: true },
  // MongoDB removes the OTP after 10 minutes.
  // This matches the OTP controller and the email message.
  createdAt: { type: Date, default: Date.now, index: { expires: 600 } },
});

const OTP = mongoose.model("OTP", otpSchema);

export default OTP;
