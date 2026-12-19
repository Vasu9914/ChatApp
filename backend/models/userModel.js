import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
      required: false,
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },
    friends: [
      {
        type: mongoose.Schema.Types.ObjectId, // store reference to another user
        ref: "User",
      },
    ],

    blockedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    pendingRequests: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    sentRequests: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    lastSeen: {
      type: Date,
      default: Date.now,
    },
    avatar: {
      type: String, // URL for profile photo
      default: "",
    },
    status: {
      type: String, // "Hey there! I am using ChatApp"
      default: "",
    },
    tokenVersion: {
      type: Number,
      default: 1,
    },
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
