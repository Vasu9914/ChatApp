import userModel from "../models/userModel.js";
import jwt from "jsonwebtoken";
import asyncHandler from "../utils/asyncHandler.js";
import { validateEmail, validateName } from "../utils/validation.js";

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
    status: status || "Hey there! I am using ChatApp",
    isOnline: true,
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
      $set: { isOnline: true, lastSeen: Date.now() },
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

export { SignUp, Login };