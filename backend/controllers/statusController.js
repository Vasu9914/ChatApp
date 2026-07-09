import userModel from "../models/userModel.js";
import mongoose from "mongoose";
import asyncHandler from "../utils/asyncHandler.js";

const getOnlineStatus = asyncHandler(async (req, res) => {
	try {
		const io = req.app.get("io");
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

		const room = io.sockets.adapter.rooms.get(friendId.toString());

		const isOnline = room?.size > 0;

		console.log("room:", room);
		console.log(`Friend ID: ${friendId}, Is Online: ${isOnline}`);

		if(!isOnline) {			
			await userModel.findByIdAndUpdate(friendId, { lastSeen: new Date() });
		}

		return res.status(200).json({
			success: true,
			friendId,
			isOnline,
			lastSeen: isOnline ? null : new Date(), 
		});
	} catch (error) {
		console.error("Error fetching online status:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to fetch online status",
		});
	}
});

export { getOnlineStatus };
