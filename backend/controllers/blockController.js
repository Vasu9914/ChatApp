import userModel from "../models/userModel.js";
import mongoose from "mongoose";
import asyncHandler from "../utils/asyncHandler.js";
import { getIO } from "../config/socket.js";
import { SOCKET_EVENTS } from "../constants/socketEvents.js";

const blockUser = asyncHandler(async (req, res) => {
  try {
    const userId = req.user._id;
    const { friendId } = req.body || {};

    if (!friendId) {
      return res.status(400).json({
        success: false,
        message: "Friend ID is required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(friendId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid friend ID format",
      });
    }

    if (friendId.toString() === userId.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot block yourself",
      });
    }

    const user = await userModel.findById(userId);
    const friend = await userModel.findById(friendId);
    if (!user || !friend) {
      return res.status(404).json({
        success: false,
        message: "User or friend not found",
      });
    }

    if ((user.blockedUsers || []).includes(friendId)) {
      return res.status(400).json({
        success: false,
        message: "This user is already in your blocked list",
      });
    }

    // --- Clean up USER's side ---
    user.blockedUsers = user.blockedUsers || [];
    user.blockedUsers.push(friendId);
    user.friends = (user.friends || []).filter((id) => id.toString() !== friendId.toString());
    user.pendingRequests = (user.pendingRequests || []).filter((id) => id.toString() !== friendId.toString());
    user.sentRequests = (user.sentRequests || []).filter((id) => id.toString() !== friendId.toString());

    // --- Clean up FRIEND's side (the missing piece) --                                                            -
    friend.friends = (friend.friends || []).filter((id) => id.toString() !== userId.toString());
    friend.pendingRequests = (friend.pendingRequests || []).filter((id) => id.toString() !== userId.toString());
    friend.sentRequests = (friend.sentRequests || []).filter((id) => id.toString() !== userId.toString());

    await user.save();
    await friend.save(); // ⚠️ was missing before

    const updatedUser = await userModel.findById(userId).populate([
      { path: "friends", select: "name email avatar status" },
      { path: "blockedUsers", select: "name email avatar status" },
    ]);

    return res.status(200).json({
      success: true,
      message: "User blocked successfully",
      user: updatedUser,
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Failed to block user",
    });
  }
});

const unblockUser = asyncHandler(async (req, res) => {
  try {
    const userId = req.user._id;
    const { friendId } = req.body || {};

    if (!friendId) {
      return res.status(400).json({
        success: false,
        message: "Friend ID is required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(friendId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid friend ID format",
      });
    }

    const user = await userModel.findById(userId);
    const friend = await userModel.findById(friendId);
    if (!user || !friend) {
      return res.status(404).json({
        success: false,
        message: "User or friend not found",
      });
    }

    if (!(user.blockedUsers || []).includes(friendId)) {
      return res.status(400).json({
        success: false,
        message: "This user is not in your blocked list",
      });
    }

    // Just remove from blockedUsers — do NOT re-add to friends.
    // Unblocking restores the ABILITY to interact, not the friendship itself.
    // A fresh friend request is required to become friends again.
    user.blockedUsers.pull(friendId);
    await user.save();

    const updatedUser = await userModel.findById(userId).populate([
      { path: "friends", select: "name email avatar status" },
      { path: "blockedUsers", select: "name email avatar status" },
    ]);

    getIO().to(friendId.toString()).emit(SOCKET_EVENTS.USER_UNBLOCKED, {
      unblockedBy: userId,
    });

    return res.status(200).json({
      success: true,
      message: "User unblocked successfully",
      user: updatedUser,
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Failed to unblock user",
    });
  }
});

const getBlockedUsers = asyncHandler(async (req, res) => {
  try {
    const userId = req.user._id;
    const user = await userModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const blockedUsers = await userModel
      .find({
        _id: { $in: user.blockedUsers },
      })
      .select("name email avatar status");

    return res.status(200).json({
      success: true,
      blockedUsers,
      message: "Blocked users fetched successfully",
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch blocked users",
    });
  }
});

export { blockUser, unblockUser, getBlockedUsers };