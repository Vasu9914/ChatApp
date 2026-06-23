import userModel from "../models/userModel.js";
import mongoose from "mongoose";
import asyncHandler from "../utils/asyncHandler.js";
import { redisClient } from "../config/redisClient.js";

const changeOnlineStatus = asyncHandler(async (req, res) => {
	const userId = req.user._id;
	const { isOnline } = req.body || {};

	try {
		const user = await userModel.findById(userId);
		if (!user) {
			return res.status(404).json({
				success: false,
				message: "User not found",
			});
		}

		user.isOnline = isOnline;
		user.lastSeen = new Date();
		await user.save();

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
		const friendId = req.body?.friendId;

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

export { changeOnlineStatus, getOnlineStatus };
