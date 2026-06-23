import userModel from "../models/userModel.js";
import mongoose from "mongoose";
import asyncHandler from "../utils/asyncHandler.js";
import { getIO } from "../config/socket.js";
import { SOCKET_EVENTS } from "../constants/socketEvents.js";

const getFriends = asyncHandler(async (req, res) => {
	const userId = req.user._id;

	try {
		const user = await userModel
			.findById(userId)
			.populate("friends", "-password");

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

		if (friend._id.toString() === userId.toString()) {
			return res.status(400).json({
				success: false,
				message: "You cannot add yourself as a friend",
			});
		}

		if (user.blockedUsers && user.blockedUsers.includes(friend._id)) {
			return res.status(400).json({
				success: false,
				message: "You have blocked this user. Unblock them first to send a friend request",
			});
		}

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

		user.sentRequests.push(friend._id);
		friend.pendingRequests.push(user._id);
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

const deleteFriend = asyncHandler(async (req, res) => {
	const userId = req.user._id;

	try {
		const { friendId } = req.body || {};

		if (!friendId) {
			return res.status(400).json({
				success: false,
				message: "Friend ID is required to delete a friend",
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

		if (!friend) {
			return res.status(404).json({
				success: false,
				message: "Friend not found",
			});
		}

		if (!user) {
			return res.status(404).json({ success: false, message: "User not found" });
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

		getIO().to(userId.toString()).emit(SOCKET_EVENTS.FRIEND_DELETED, { friendId });
		getIO().to(friendId.toString()).emit(SOCKET_EVENTS.FRIEND_DELETED, { friendId: userId });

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

const acceptRequest = asyncHandler(async (req, res) => {
	try {
		const { friendId } = req.body || {};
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
				message: "Invalid friend ID format",
			});
		}

		const user = await userModel.findById(userId);
		if (!user) {
			return res.status(404).json({ success: false, message: "User not found" });
		}

		const requester = await userModel.findById(friendId);
		if (!requester) {
			return res.status(404).json({
				success: false,
				message: "Requester not found",
			});
		}

		if ((user.blockedUsers || []).includes(friendId)) {
			return res.status(400).json({
				success: false,
				message: "You have blocked this user. Unblock them first to accept their request",
			});
		}

		if ((requester.blockedUsers || []).includes(userId)) {
			return res.status(400).json({
				success: false,
				message: "This user has blocked you. Their requests cannot be accepted",
			});
		}

		if ((user.friends || []).includes(friendId)) {
			return res.status(400).json({
				success: false,
				message: "This user is already in your friend list",
			});
		}

		user.friends = user.friends || [];
		requester.friends = requester.friends || [];
		user.friends.push(friendId);
		requester.friends.push(userId);

		user.pendingRequests = (user.pendingRequests || []).filter((id) => id.toString() !== friendId);
		requester.sentRequests = (requester.sentRequests || []).filter((id) => id.toString() !== userId.toString());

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

		if (req.app.get("io")) {
			getIO().to(friendId).emit(SOCKET_EVENTS.FRIEND_REQUEST_ACCEPTED, {
				friendId: userId,
				friend: {
					_id: user._id,
					name: user.name,
					email: user.email,
					avatar: user.avatar,
					status: user.status,
				},
			});
		}

		const updatedUser = await userModel.findById(userId).populate([
			{ path: "friends", select: "name email avatar status" },
			{ path: "blockedUsers", select: "name email avatar status" },
			{ path: "pendingRequests", select: "name email avatar status" },
			{ path: "sentRequests", select: "name email avatar status" },
		]);

		return res.status(200).json({
			success: true,
			message: "Friend request accepted successfully",
			user: updatedUser,
		});
	} catch (error) {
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
				message: "Invalid friend ID format",
			});
		}

		const user = await userModel.findById(userId);
		if (!user) {
			return res.status(404).json({ success: false, message: "User not found" });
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

		if ((user.blockedUsers || []).includes(friendId)) {
			user.pendingRequests = (user.pendingRequests || []).filter((id) => id.toString() !== friendId);
			requester.sentRequests = (requester.sentRequests || []).filter((id) => id.toString() !== userId.toString());
			await user.save();
			await requester.save();

			return res.status(200).json({
				success: true,
				message: "Request rejected (blocked user auto-rejected)",
				user,
			});
		}

		user.pendingRequests = (user.pendingRequests || []).filter((id) => id.toString() !== friendId);
		requester.sentRequests = (requester.sentRequests || []).filter((id) => id.toString() !== userId.toString());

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

		if (req.app.get("io")) {
			getIO().to(friendId).emit(SOCKET_EVENTS.FRIEND_REQUEST_REJECTED, {
				friendId: userId,
				message: "Your friend request was rejected",
			});
		}

		const updatedUser = await userModel.findById(userId).populate([
			{ path: "friends", select: "name email avatar status" },
			{ path: "blockedUsers", select: "name email avatar status" },
			{ path: "pendingRequests", select: "name email avatar status" },
			{ path: "sentRequests", select: "name email avatar status" },
		]);

		return res.status(200).json({
			success: true,
			message: "Friend request rejected successfully",
			user: updatedUser,
		});
	} catch (error) {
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

		if (!((user.sentRequests || []).map(String).includes(String(friendId)))) {
			return res.status(400).json({
				success: false,
				message: "No sent friend request to cancel",
			});
		}

		user.sentRequests = (user.sentRequests || []).filter((id) => id.toString() !== friendId.toString());
		friend.pendingRequests = (friend.pendingRequests || []).filter((id) => id.toString() !== userId.toString());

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

		if (req.app.get("io")) {
			getIO().to(friendId.toString()).emit(SOCKET_EVENTS.FRIEND_REQUEST_CANCELLED, {
				friendId: userId,
				message: "Friend request cancelled",
			});
		}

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

		const user = await userModel.findById(userId).populate("pendingRequests", "name email avatar status").populate("sentRequests", "name email avatar status");
		if (!user) {
			return res.status(404).json({
				success: false,
				message: "User not found",
			});
		}

		return res.status(200).json({
			success: true,
			pendingRequests: user.pendingRequests,
			sentRequests: user.sentRequests,
		});
	} catch (error) {
		console.error("Error fetching friend requests:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to fetch friend requests",
		});
	}
});

export {
	getFriends,
	AddFriend,
	deleteFriend,
	acceptRequest,
	rejectRequest,
	cancelRequest,
	getAllRequests,
};

