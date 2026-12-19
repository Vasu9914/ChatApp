import userModel from "../models/userModel.js";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import asyncHandler from "../utils/asyncHandler.js";
import { validateEmail, validateName } from "../utils/validation.js";

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// sign up
const SignUp = asyncHandler(async (req, res) => {
  const { name, email, password, status } = req.body || {};

  if (!name || !email || !password) {
    return res.status(400).json({ success: false, message: "Name, email, and password are required" });
  }

  if (!validateEmail(email)) {
    return res.status(400).json({ success: false, message: "Invalid email format" });
  }

  if (!validateName(name)) {
    return res.status(400).json({ success: false, message: "Invalid name" });
  }

  if (password.length < 6) {
    return res.status(400).json({ success: false, message: "Password too short" });
  }

  const existingUser = await userModel.findOne({ email });
  if (existingUser) {
    return res.status(400).json({ success: false, message: "User already exists" });
  }

  const newUser = new userModel({
    name,
    email,
    password,
    status: status || "Hey there! I am using ChatApp"
  });

  await newUser.save();

  const token = jwt.sign(
    { id: newUser._id, email: newUser.email, tokenVersion: newUser.tokenVersion ?? 1 },
    process.env.JWT_SECRET
  );

  res.status(201).json({ success: true, user: newUser, token });
});

// login
const Login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};

  const user = await userModel.findOneAndUpdate(
    { email, password },
    {
      $inc: { tokenVersion: 1 },
    },
    { new: true }
  ).select("-password");

  if (!user) {
    return res.status(401).json({ success: false, message: "Invalid credentials" });
  }

  const token = jwt.sign(
    { id: user._id, email: user.email, tokenVersion: user.tokenVersion ?? 1 },
    process.env.JWT_SECRET
  );

  res.json({ success: true, user, token });
});

// Google login
const GoogleLogin = asyncHandler(async (req, res) => {
  const { credential } = req.body || {};

  if (!credential) {
    return res.status(400).json({ success: false, message: "Google credential is required" });
  }

  if (!process.env.GOOGLE_CLIENT_ID) {
    return res.status(500).json({ success: false, message: "Google OAuth is not configured" });
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    return res.status(401).json({ success: false, message: "Invalid Google credential" });
  }

  if (!payload?.email || payload.email_verified !== true) {
    return res.status(401).json({ success: false, message: "Google email is not verified" });
  }

  const googleEmail = payload.email.toLowerCase();
  let user = await userModel.findOne({ googleId: payload.sub });

  if (!user) {
    const existingUser = await userModel.findOne({ email: googleEmail });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Sign in to your existing account and link Google.",
      });
    }

    user = await userModel.create({
      name: payload.name || googleEmail.split("@")[0],
      email: googleEmail,
      googleId: payload.sub,
      avatar: payload.picture || "",
      status: "Hey there! I am using ChatApp",
    });
  }

  const token = jwt.sign(
    { id: user._id, email: user.email, tokenVersion: user.tokenVersion ?? 1 },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  const safeUser = user.toObject();
  delete safeUser.password;
  res.json({ success: true, user: safeUser, token });
});

// Link Google to the currently authenticated local account.
const LinkGoogle = asyncHandler(async (req, res) => {
  const { credential } = req.body || {};

  if (!credential) {
    return res.status(400).json({ success: false, message: "Google credential is required" });
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    return res.status(401).json({ success: false, message: "Invalid Google credential" });
  }

  if (!payload?.email || payload.email_verified !== true) {
    return res.status(401).json({ success: false, message: "Google email is not verified" });
  }

  const googleEmail = payload.email.toLowerCase();
  if (googleEmail !== req.user.email.toLowerCase()) {
    return res.status(409).json({
      success: false,
      message: "Your Google email must match your ChatApp email.",
    });
  }

  const linkedUser = await userModel.findOne({ googleId: payload.sub });
  if (linkedUser && linkedUser._id.toString() !== req.user._id.toString()) {
    return res.status(409).json({
      success: false,
      message: "This Google account is already linked to another account.",
    });
  }

  const updateData = { googleId: payload.sub };
  if (!req.user.avatar && payload.picture) {
    updateData.avatar = payload.picture;
  }

  const user = await userModel.findByIdAndUpdate(
    req.user._id,
    updateData,
    { new: true }
  ).select("-password");

  res.json({
    success: true,
    message: "Google account linked successfully.",
    user,
  });
});

export { SignUp, Login, GoogleLogin, LinkGoogle };
