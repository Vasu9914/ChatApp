import userModel from "../models/userModel.js";
import jwt from "jsonwebtoken";
import { v2 as cloudinary } from "cloudinary";
import { redisClient } from "../config/redisClient.js";
// sign up
const SignUp = async (req, res) => {
  const { name, email, password, status } = req.body;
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
        tokenVersion: 1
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
};

// login
const Login = async (req, res) => {
  const { email, password } = req.body;
  console.log("Login request received:", req.body);
  try {
    const user = await userModel
      .findOne({ email, password })
      .select("-password"); // Exclude password from response

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    await userModel.updateOne(
      { _id: user._id },
      {
        isOnline: true, lastSeen: Date.now(),
        tokenVersion: 1
      }
    );

    // Set user as online in Redis
    try {
      await redisClient.setEx(`user:${user._id}:online`, 300, "true");
    } catch (error) {
      console.error("Error setting user online in Redis:", error);
    }

    const token = jwt.sign(
      {
        id: user._id,
        email: user.email,
        tokenVersion: 1
      },
      process.env.JWT_SECRET
    );
    console.log("User logged in successfully:", user);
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
};

const getFriends = async (req, res) => {
  const userId = req.user._id;

  try {
    //here we only take unblockend user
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
};

const AddFriend = async (req, res) => {
  const io = req.app.get("io");
  try {
    const { email } = req.body;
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
    if (friend._id.toString() === userId.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot add yourself as a friend",
      });
    }

    if (user.friends.includes(friend._id)) {
      return res.status(400).json({
        success: false,
        message: "Friend already added",
      });
    }

    friend.pendingRequests = friend.pendingRequests.filter(
      (id) => id.toString() !== user._id.toString()
    );
    user.sentRequests = user.sentRequests.filter(
        (id) => id.toString() !== friend._id.toString()
    );
    user.friends.push(friend._id);
    friend.friends.push(user._id);
    


   await user.save();
   await friend.save();

    

    // Emit real-time events to both users
    console.log("Emitting friendAdded event to user:", userId);
    io.to(userId.toString()).emit("friendAdded", {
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

    console.log("Emitting friendAdded event to friend:", friend._id);
    io.to(friend._id.toString()).emit("friendAdded", {
      friend: {
        _id: user._id,
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        status: user.status,
        isOnline: user.isOnline,
        lastSeen: user.lastSeen,
      },
    }
  );

    res.status(200).json({
      success: true,
      message: "Friend added successfully",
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
};

const getUserData = async (req, res) => {
  const userId = req.user._id; // Get user ID from authenticated request

  try {
    const user = await userModel
      .findById(userId)
      .select("-password")
      .populate("friends", "-password");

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
};

const changeOnlineStatus = async (req, res) => {
  const io = req.app.get("io");
  const userId = req.user._id; // Get user ID from authenticated request
  const { isOnline } = req.body;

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

    // Also update Redis for real-time status
    if (isOnline) {
      await redisClient.setEx(`user:${userId}:online`, 300, "true"); // 5 minutes expiry
    } else {
      await redisClient.del(`user:${userId}:online`);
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
};

const getOnlineStatus = async (req, res) => {
  try {
    console.log("getOnlineStatus request received:", req.body);
    const { friendId } = req.body;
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

    const isOnline = JSON.parse(isOnlines);

    return res.status(200).json({
      success: true,
      friendId,
      isOnline: isOnline.isOnline,
      lastSeen: isOnline.lastSeen,
    });
  } catch (error) {
    console.error("Error fetching online status from Redis:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch online status",
    });
  }
};

// delete friend
const deleteFriend = async (req, res) => {
  const userId = req.user._id;
  const io = req.app.get("io");
  try {
    console.log("Delete friend request received for user:", userId);
    console.log("req.body:", req.body);
    const { friendId } = req.body;

    const user = await userModel.findById(userId);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    if (!user.friends.includes(friendId)) {
      return res.status(400).json({
        success: false,
        message: "Friend not found in your friend list",
      });
    }

    user.friends = user.friends.filter((id) => id.toString() !== friendId);
    await user.save();
    console.log("Friend removed from user's friend list:", friendId);
    console.log("Emitting friendDeleted event to user:", userId);
    io.to(userId.toString()).emit("friendDeleted", {
      friendId,
    }); // Notify the user that a friend has been deleted
    res.status(200).json({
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
};

const UpdateProfile = async (req, res) => {
  try {
    const userId = req.user._id; // Get user ID from authenticated request
    const { name, email, status } = req.body;

    if (!name || !email) {
      return res.status(400).json({
        success: false,
        message: "Name and email are required",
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
    user.email = email;
    user.status = status || user.status; // Update status if provided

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
};
const blockUser = async (req, res) => {
  try {
    const userId = req.user._id;
    const { friendId } = req.body;
    const user = await userModel.findById(userId);
    const friend = await userModel.findById(friendId);
    if (!user || !friend) {
      return res.status(404).json({
        success: false,
        message: "User or friend not found",
      });
    }
    // Add friend to user's blocked list
    user.blockedUsers.push(friendId);
    await user.save();
    return res.status(200).json({
      success: true,
      message: "User blocked successfully",
      user: {
        _id: friend._id,
        name: friend.name,
        email: friend.email,
        avatar: friend.avatar,
        status: friend.status,
      },
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Failed to block user",
    });
  }
};

const unblockUser = async (req, res) => {
  try {
    const userId = req.user._id;
    const { friendId } = req.body;
    const user = await userModel.findById(userId);
    const friend = await userModel.findById(friendId);
    if (!user || !friend) {
      return res.status(404).json({
        success: false,
        message: "User or friend not found",
      });
    }
    // Remove friend from user's blocked list
    user.blockedUsers.pull(friendId);
    await user.save();
    return res.status(200).json({
      success: true,
      message: "User unblocked successfully",
      user: {
        _id: friend._id,
        name: friend.name,
        email: friend.email,
        avatar: friend.avatar,
        status: friend.status,
      },
    });
  } catch {
    return res.status(500).json({
      success: false,
      message: "Failed to unblock user",
    });
  }
};

const getBlockedUsers = async (req, res) => {
  try {
    const userId = req.user._id;
    const user = await userModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    //only like name , email , avtar , status ,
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
};



const sendRequest = async (req, res) => {
  try {
    const userId = req.user._id;
    const { email } = req.body;
    console.log("userId:", userId);
    console.log("friendEmail:", email);
    const user = await userModel.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    
    if (user.sentRequests.includes(friendId)) {
      return res.status(400).json({
        success: false,
        message: "Friend request already sent",
      });
    }

    const friend = await userModel.findOne({ email });
    console.log("friend:", friend);
    if (!friend) {
      return res.status(404).json({
        success: false,
        message: "Friend not found",
      });
    }

    friend.pendingRequests.push(userId);
    user.sentRequests.push(friend._id);
    await friend.save();
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Friend request sent successfully",
    });
  } catch (error) {
    console.error("Error sending friend request:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });

  }
}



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
  sendRequest
};
