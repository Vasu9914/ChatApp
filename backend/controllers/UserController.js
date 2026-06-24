import userModel from "../models/userModel.js";
import jwt from "jsonwebtoken";
import { v2 as cloudinary } from "cloudinary";
import { redisClient } from "../config/redisClient.js";
import mongoose from "mongoose";
import { validateEmail, validateName } from "../utils/validation.js";
import { getIO } from "../config/socket.js";
import asyncHandler from "../utils/asyncHandler.js";
import { SOCKET_EVENTS } from "../constants/socketEvents.js";
// sign up
const SignUp = asyncHandler(async (req, res) => {
  const { name, email, password, status } = req.body || {};
  
  if (!name || !email || !password) {
    return res.status(400).json({
      success: false,
      message: "Name, email, and password are required"
    });
  }

  if (!validateEmail(email)) {
    return res.status(400).json({
      success: false,
      message: "Invalid email format. Please enter a valid email address"
    });
  }

  if (!validateName(name)) {
    return res.status(400).json({
      success: false,
      message: "Name must be at least 2 characters and contain only letters and spaces"
    });
  }

  if (password.length < 6) {
    return res.status(400).json({
      success: false,
      message: "Password must be at least 6 characters long"
    });
  }
  
  console.log("SignUp request received:", req.body);
  try {
    const existingUser = await userModel.findOne({ email });
    console.log("Checking for existing user:", existingUser);
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User already exists",
      });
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
      {
        id: newUser._id,
        email: newUser.email,
        tokenVersion: newUser.tokenVersion ?? 1,
      },
      process.env.JWT_SECRET
    );

    res.status(201).json({
      success: true,
      message: "User created successfully",
      user: newUser,
      token, // send token back to client
    });
  } catch (error) {
    console.error("Error creating user:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

// login
const Login = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  
  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: "Email and password are required"
    });
  }

  if (!validateEmail(email)) {
    return res.status(400).json({
      success: false,
      message: "Invalid email format. Please enter a valid email address"
    });
  }
  
  console.log("Login request received:", req.body);
  try {
    const user = await userModel
      .findOneAndUpdate(
        { email, password },
        {
          $set: {
            isOnline: true,
            lastSeen: Date.now(),
          },
          $inc: {
            tokenVersion: 1,
          },
        },
        {
          new: true,
        }
      )
      .select("-password"); // Exclude password from response

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Set user as online in Redis with consistent payload shape.
    try {
      await redisClient.set(
        `user:${user._id}:online`,
        JSON.stringify({
          isOnline: true,
          lastSeen: new Date().toISOString(),
        })
      );
      await redisClient.expire(`user:${user._id}:online`, 300);
    } catch (error) {
      console.error("Error setting user online in Redis:", error);
    }

    const token = jwt.sign(
      {
        id: user._id,
        email: user.email,
        tokenVersion: user.tokenVersion ?? 1,
      },
      process.env.JWT_SECRET
    );
    
    res.status(200).json({
      success: true,
      message: "Login successful",
      user,
      token, // send token back to client
    });
  } catch (error) {
    console.error("Error logging in:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

const getFriends = asyncHandler(async (req, res) => {
  const userId = req.user._id;

  try {
    
    const user = await userModel
      .findById(userId)
      .populate("friends", "-password");

    console.log("Unblocked users:", user);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      friends: user.friends,
    });
  } catch (error) {
    console.error("Error fetching friends:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

const AddFriend = asyncHandler(async (req, res) => {
  const io = req.app.get("io");
  try {
    const { email } = req.body || {};
    const userId = req.user._id;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required to add a friend",
      });
    }

    const user = await userModel.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    const friend = await userModel.findOne({ email });
    if (!friend) {
      return res.status(404).json({
        success: false,
        message: "Friend not found",
      });
    }

    // Prevent users from adding themselves
    if (friend._id.toString() == userId.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot add yourself as a friend",
      });
    }
    
    // Check if user has blocked this friend
    if (user.blockedUsers && user.blockedUsers.includes(friend._id)) {
      return res.status(400).json({
        success: false,
        message: "You have blocked this user. Unblock them first to send a friend request",
      });
    }
    
    // Check if friend has blocked this user
    if (friend.blockedUsers && friend.blockedUsers.includes(user._id)) {
      return res.status(400).json({
        success: false,
        message: "This user has blocked you. You cannot send them a friend request",
      });
    }
    
    if (user.friends && user.friends.includes(friend._id)) {
      return res.status(400).json({
        success: false,
        message: "Friend already added",
      });
    }
    // Check if request already exists
    if (user.sentRequests && user.sentRequests.includes(friend._id)) {
      return res.status(400).json({
        success: false,
        message: "Friend request already sent",
      });
    }

    if (friend.pendingRequests && friend.pendingRequests.includes(user._id)) {
      return res.status(400).json({
        success: false,
        message: "Friend request already pending",
      });
    }

    // Add friend request logic
    user.sentRequests.push(friend._id);        // Sender gets sent request
    friend.pendingRequests.push(user._id);     // Receiver gets pending request
    await user.save();
    await friend.save();

      getIO().to(friend._id.toString()).emit(SOCKET_EVENTS.FRIEND_REQUEST_RECEIVED, {
        friend: {
          _id: user._id,
          name: user.name,
          email: user.email,
          avatar: user.avatar,
          status: user.status,
          isOnline: user.isOnline,
          lastSeen: user.lastSeen,
        },
      });
      console.log("Emitted friendRequestReceived event to:", friend._id);

      getIO().to(userId.toString()).emit(SOCKET_EVENTS.FRIEND_REQUEST_SENT, {
        friend: {
          _id: friend._id,
          name: friend.name,
          email: friend.email,
          avatar: friend.avatar,
          status: friend.status,
          isOnline: friend.isOnline,

          lastSeen: friend.lastSeen,
        },
      });
      console.log("Emitted friendRequestSent event to:", userId);

    return res.status(200).json({
      success: true,
      message: "Friend request sent successfully",
      friend: {
        _id: friend._id,
        name: friend.name,
        email: friend.email,
      },
    });
  } catch (error) {
    console.error("Error adding friend:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

const getUserData = asyncHandler(async (req, res) => {
  const userId = req.user._id; 

  try {
    // const user = await userModel
    //   .findById(userId)
    //   .select("-password")
    //   .populate("friends", "-password");
const user = await userModel
  .findById(userId)
  .select("-password")
  .populate([
    { path: "friends", select: "name email avatar status isOnline" },
    { path: "blockedUsers", select: "name email avatar status" },
    { path: "pendingRequests", select: "name email avatar status" },
    { path: "sentRequests", select: "name email avatar status" },
  ]);

    if (!user) {

      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("Error fetching user data:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

const changeOnlineStatus = asyncHandler(async (req, res) => {
  const io = req.app.get("io");
  const userId = req.user._id; // Get user ID from authenticated request
  const { isOnline } = req.body || {};

  try {
    const user = await userModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    user.isOnline = isOnline; // Store as boolean
    user.lastSeen = new Date(); // Update last seen time
    await user.save();

    // Also update Redis for real-time status with consistent payload.
    if (isOnline) {
      await redisClient.set(
        `user:${userId}:online`,
        JSON.stringify({
          isOnline: true,
          lastSeen: new Date().toISOString(),
        })
      );
      await redisClient.expire(`user:${userId}:online`, 300);
    } else {
      await redisClient.set(
        `user:${userId}:online`,
        JSON.stringify({
          isOnline: false,
          lastSeen: new Date().toISOString(),
        })
      );
      await redisClient.expire(`user:${userId}:online`, 3600);
    }

    res.status(200).json({
      success: true,
      message: "Status updated successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        status: user.status,
        isOnline: user.isOnline,
        lastSeen: user.lastSeen,
      },
    });
  } catch (error) {
    console.error("Error changing status:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

const getOnlineStatus = asyncHandler(async (req, res) => {
  try {
    console.log("getOnlineStatus request received:", req.body);
    const friendId = req.body?.friendId;
    
    if (!friendId) {
      return res.status(400).json({
        success: false,
        message: "Friend ID is required"
      });
    }
    
    if (!mongoose.Types.ObjectId.isValid(friendId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid friend ID format"
      });
    }
    
    console.log("Fetching online status for friendId:", friendId);
    const isOnlines = await redisClient.get(`user:${friendId}:online`);

    if (!isOnlines) {
      return res.status(200).json({
        success: true,
        friendId,
        isOnline: false,
        lastSeen: null,
      });
    }

    const parsedStatus = JSON.parse(isOnlines);
    // Backward compatibility for old values like "true".
    const status =
      typeof parsedStatus === "boolean"
        ? { isOnline: parsedStatus, lastSeen: null }
        : parsedStatus;

    return res.status(200).json({
      success: true,
      friendId,
      isOnline: Boolean(status?.isOnline),
      lastSeen: status?.lastSeen || null,
    });
  } catch (error) {
    console.error("Error fetching online status from Redis:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch online status",
    });
  }
});

// delete friend
const deleteFriend = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const io = req.app.get("io");
  try {
    console.log("Delete friend request received for user:", userId);
    console.log("req.body:", req.body);
    const { friendId } = req.body || {};

    if(!friendId) {
      return res.status(400).json({
        success: false,
        message: "Friend ID is required to delete a friend",
      });
    }
    
    if (!mongoose.Types.ObjectId.isValid(friendId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid friend ID format"
      });
    }
    
    const user = await userModel.findById(userId);
    const friend = await userModel.findById(friendId);

    if (!friend) {
      return res.status(404).json({
        success: false,
        message: "Friend not found",
      });
    }
    
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    if (!user.friends || !user.friends.includes(friendId)) {
      return res.status(400).json({
        success: false,
        message: "Friend not found in your friend list",
      });
    }

    friend.friends = (friend.friends || []).filter((id) => id.toString() !== userId.toString());

    user.friends = (user.friends || []).filter((id) => id.toString() !== friendId);
    await user.save();
    await friend.save();
    console.log("Friend removed from user's friend list:", friendId);
    console.log("Emitting friendDeleted event to user:", userId);
    getIO().to(userId.toString()).emit(SOCKET_EVENTS.FRIEND_DELETED, {
      friendId,
    }); // Notify the user that a friend has been deleted
    getIO().to(friendId.toString()).emit(SOCKET_EVENTS.FRIEND_DELETED, {
      friendId: userId,
    });
    return res.status(200).json({
      success: true,
      message: "Friend removed from your list",
    });
  } catch (error) {
    console.error("Error deleting friend:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});

const UpdateProfile = asyncHandler(async (req, res) => {
  try {
    const userId = req.user._id; 
    const { name, email, status } = req.body || {};

    if (!name && !status ) {
      return res.status(400).json({
        success: false,
        message: "At least one field (name or status) is required to update profile",
      });
    }

    const user = await userModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    user.name = name;
    user.status = status || user.status; // Update status if provided
    console.log("req.file:", req.file); 

    // Handle avatar upload if file is provided
    if (req.file) {
      const result = await cloudinary.uploader.upload(req.file.path, {
        resource_type: "image",
        folder: "profilePhotos",
      });
      user.avatar = result.secure_url; // Save the avatar URL
      console.log("Avatar uploaded to Cloudinary:", result.secure_url);
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        status: user.status,
        avatar: user.avatar,
      },
    });
  } catch (error) {
    console.error("Error updating profile:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
});
const blockUser = asyncHandler(async (req, res) => {
  try {
    const userId = req.user._id;
    const { friendId } = req.body || {};
    
    if (!friendId) {
      return res.status(400).json({
        success: false,
        message: "Friend ID is required"
      });
    }
    
    if (!mongoose.Types.ObjectId.isValid(friendId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid friend ID format"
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
    
    if((user.blockedUsers || []).includes(friendId)) {
      return res.status(400).json({
        success: false,
        message: "This user is already in your blocked list",
      });
    }

    // Add friend to user's blocked list AND remove from friends
    user.blockedUsers = user.blockedUsers || [];
    user.blockedUsers.push(friendId);
    
    // Remove from friends list if they're a friend
    user.friends = (user.friends || []).filter(id => id.toString() !== friendId.toString());
    
    // Clear any pending requests from the blocked user
    user.pendingRequests = (user.pendingRequests || []).filter(id => id.toString() !== friendId.toString());
    
    // Clear any sent requests to the blocked user
    user.sentRequests = (user.sentRequests || []).filter(id => id.toString() !== friendId.toString());
    
    await user.save();
    
    // Fetch updated user with populated friends and blockedUsers
    const updatedUser = await userModel.findById(userId).populate([
      { path: "friends", select: "name email avatar status" },
      { path: "blockedUsers", select: "name email avatar status" }
    ]);
    
    // Emit socket event to blocked user that they were blocked
    getIO().to(friendId.toString()).emit(SOCKET_EVENTS.USER_BLOCKED, {
      userId: userId,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
      }
    });
    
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
        message: "Friend ID is required"
      });
    }
    
    if (!mongoose.Types.ObjectId.isValid(friendId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid friend ID format"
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
    if(!(user.blockedUsers || []).includes(friendId)) {
      return res.status(400).json({
        success: false,
        message: "This user is not in your blocked list",
      });
    } 

    // Remove friend from user's blocked list
    user.blockedUsers = user.blockedUsers || [];
    user.blockedUsers.pull(friendId);
    
    // Add friend back to friends list
    user.friends = user.friends || [];
    if (!user.friends.includes(friendId)) {
      user.friends.push(friendId);
    }
    
    await user.save();
    
    // Fetch updated user with populated friends
    const updatedUser = await userModel.findById(userId).populate([
      { path: "friends", select: "name email avatar status" },
      { path: "blockedUsers", select: "name email avatar status" }
    ]);
    
    // Emit socket event to unblocked user to add blocker back to their friends
    getIO().to(friendId.toString()).emit(SOCKET_EVENTS.USER_UNBLOCKED, {
      userId: userId,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        status: user.status,
      }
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

const acceptRequest = asyncHandler(async (req, res) => {

  try {
    const { friendId } = req.body || {};
    console.log("Accept friend request received for user:", req.user._id);
    const userId = req.user._id;
    
    if (!friendId) {
      return res.status(400).json({
        success: false,
        message: "Request ID is required to accept a friend request",
      });
    }
    
    if (!mongoose.Types.ObjectId.isValid(friendId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid friend ID format"
      });
    }

    console.log("Accepting friend request from:", friendId, "to user:", userId);

    if (!friendId) {
      return res.status(400).json({
        success: false,
        message: "Request ID is required to accept a friend request",
      });
    }
    console.log("Finding user with ID:", userId);
    const user = await userModel.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    console.log("Finding requester with ID:", friendId);
    const requester = await userModel.findById(friendId);
    if (!requester) {
      return res.status(404).json({
        success: false,
        message: "Requester not found",
      });
    }

    // Check if user has blocked the requester
    if ((user.blockedUsers || []).includes(friendId)) {
      return res.status(400).json({
        success: false,
        message: "You have blocked this user. Unblock them first to accept their request",
      });
    }
    
    // Check if requester has blocked the user
    if ((requester.blockedUsers || []).includes(userId)) {
      return res.status(400).json({
        success: false,
        message: "This user has blocked you. Their requests cannot be accepted",
      });
    }

    console.log("Checking if they are already friends");
    console.log("User's friends:", user.friends);
    
    if ((user.friends || []).includes(friendId)) {
      return res.status(400).json({
        success: false,
        message: "This user is already in your friend list",
      });
    }
    console.log("Adding each other as friends");
    // Add each other as friends
    user.friends = user.friends || [];
    requester.friends = requester.friends || [];
    user.friends.push(friendId);
    requester.friends.push(userId);
    
    // Remove from pending and sent requests
    user.pendingRequests = (user.pendingRequests || []).filter(id => id.toString() !== friendId);
    requester.sentRequests = (requester.sentRequests || []).filter(id => id.toString() !== userId.toString());
    
    // Use MongoDB transaction to ensure atomicity - both saves succeed or both rollback
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      await user.save({ session });
      await requester.save({ session });
      await session.commitTransaction();
    } catch (error) {
      await session.abortTransaction();
      throw error;
    }
    session.endSession();
    
    // Emit socket events to notify both users
    const io = req.app.get('io');
    if (io) {
      // Notify the requester that their request was accepted
      getIO().to(friendId).emit(SOCKET_EVENTS.FRIEND_REQUEST_ACCEPTED, {
        friendId: userId,
        friend: {
          _id: user._id,
          name: user.name,
          email: user.email,
          avatar: user.avatar,
          status: user.status
        }
      });
      
    }

    // Fetch updated user with populated friends
    const updatedUser = await userModel.findById(userId).populate([
      { path: "friends", select: "name email avatar status" },
      { path: "blockedUsers", select: "name email avatar status" },
      { path: "pendingRequests", select: "name email avatar status" },
      { path: "sentRequests", select: "name email avatar status" }
    ]);
    
    return res.status(200).json({
      success: true,
      message: "Friend request accepted successfully",
      user: updatedUser,
    });
  }
  catch (error) {
    console.error("Error accepting friend request:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }


});



const rejectRequest = asyncHandler(async (req, res) => {

  try {
    const { friendId } = req.body || {};
    const userId = req.user._id;

    if (!friendId) {
      return res.status(400).json({
        success: false,
        message: "Friend ID is required to reject a friend request",
      });
    }
    
    if (!mongoose.Types.ObjectId.isValid(friendId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid friend ID format"
      });
    }

    const user = await userModel.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    const requester = await userModel.findById(friendId);
    if (!requester) {
      return res.status(404).json({
        success: false,
        message: "Friend not found",
      });
    }

    if ((user.friends || []).includes(friendId)) {
      return res.status(400).json({
        success: false,
        message: "This user is already in your friend list",
      });
    }
    
    // Auto-reject if user has blocked this requester
    if ((user.blockedUsers || []).includes(friendId)) {
      user.pendingRequests = (user.pendingRequests || []).filter(id => id.toString() !== friendId);
      requester.sentRequests = (requester.sentRequests || []).filter(id => id.toString() !== userId.toString());
      await user.save();
      await requester.save();
      
      return res.status(200).json({
        success: true,
        message: "Request rejected (blocked user auto-rejected)",
        user
      });
    }
    
    // Remove from pending and sent requests
    user.pendingRequests = (user.pendingRequests || []).filter(id => id.toString() !== friendId);
    requester.sentRequests = (requester.sentRequests || []).filter(id => id.toString() !== userId.toString());
    
    // Use MongoDB transaction to ensure atomicity - both saves succeed or both rollback
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      await user.save({ session });
      await requester.save({ session });
      await session.commitTransaction();
    } catch (error) {
      await session.abortTransaction();
      throw error;
    }
    session.endSession();
    
    // Emit socket event to notify the requester that their request was rejected
    const io = req.app.get('io');
    if (io) {
      getIO().to(friendId).emit(SOCKET_EVENTS.FRIEND_REQUEST_REJECTED, {
        friendId: userId,
        message: 'Your friend request was rejected'
      });
    }

    // Fetch updated user with populated data
    const updatedUser = await userModel.findById(userId).populate([
      { path: "friends", select: "name email avatar status" },
      { path: "blockedUsers", select: "name email avatar status" },
      { path: "pendingRequests", select: "name email avatar status" },
      { path: "sentRequests", select: "name email avatar status" }
    ]);
    
    return res.status(200).json({
      success: true,
      message: "Friend request rejected successfully",
      user: updatedUser,
    });
  }
  catch (error) {
    console.error("Error rejecting friend request:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  } 
}); 


const cancelRequest = asyncHandler(async (req, res) => {
  try {
    const { friendId } = req.body || {};
    const userId = req.user._id;

    if (!friendId) {
      return res.status(400).json({
        success: false,
        message: "Friend ID is required to cancel a friend request",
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

    // Ensure a sent request exists
    if (!((user.sentRequests || []).map(String).includes(String(friendId)))) {
      return res.status(400).json({
        success: false,
        message: "No sent friend request to cancel",
      });
    }

    // Remove from sender's sentRequests and receiver's pendingRequests
    user.sentRequests = (user.sentRequests || []).filter(id => id.toString() !== friendId.toString());
    friend.pendingRequests = (friend.pendingRequests || []).filter(id => id.toString() !== userId.toString());

    // Use transaction to ensure both saves succeed
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      await user.save({ session });
      await friend.save({ session });
      await session.commitTransaction();
    } catch (error) {
      await session.abortTransaction();
      throw error;
    }
    session.endSession();

    // Notify the receiver in real-time to remove the pending request
    const io = req.app.get('io');
    if (io) {
      getIO().to(friendId.toString()).emit(SOCKET_EVENTS.FRIEND_REQUEST_CANCELLED, {
        friendId: userId,
        message: 'Friend request cancelled'
      });
    }

    // Return updated user info (populated sentRequests)
    const updatedUser = await userModel.findById(userId).populate([
      { path: "friends", select: "name email avatar status" },
      { path: "blockedUsers", select: "name email avatar status" },
      { path: "pendingRequests", select: "name email avatar status" },
      { path: "sentRequests", select: "name email avatar status" },
    ]);

    return res.status(200).json({
      success: true,
      message: "Friend request cancelled successfully",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Error cancelling friend request:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to cancel friend request",
    });
  }
});


const getAllRequests = asyncHandler(async (req, res) => {

  try {
    const userId = req.user._id;
    
    const user = await userModel.findById(userId).populate('pendingRequests', 'name email avatar status').populate('sentRequests', 'name email avatar status');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      pendingRequests: user.pendingRequests,
      sentRequests: user.sentRequests
    });
  } catch (error) {
    console.error("Error fetching friend requests:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch friend requests",
    });
  }
});

const getUserList = asyncHandler(async (req, res) => {
  const { email } = req.query || {};

  if (!email || email.trim().length < 2) {
    return res.status(400).json({
      success: false,
      message: "Search must be at least 2 characters"
    });
  }

  try {
    const users = await userModel.find({
      $or: [
        { email: { $regex: email, $options: 'i' } },
        { name: { $regex: email, $options: 'i' } }
      ]
    })
    .select('name email avatar status')
    .limit(10);

    return res.status(200).json({
      success: true,
      users
    });

  } catch (error) {
    console.error("Error fetching user list:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch user list",
    });
  }
});

export {
  SignUp,
  Login,
  getFriends,
  AddFriend,
  getUserData,
  changeOnlineStatus,
  deleteFriend,
  UpdateProfile,
  getOnlineStatus,
  blockUser,
  unblockUser,
  getBlockedUsers,
  acceptRequest,
  rejectRequest,
  cancelRequest,
  getAllRequests,
  getUserList
};
