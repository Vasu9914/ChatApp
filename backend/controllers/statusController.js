import userModel from "../models/userModel.js";
import mongoose from "mongoose";
import asyncHandler from "../utils/asyncHandler.js";
import { redisClient } from "../config/redisClient.js";
import { onlineUsers } from "../socket/socketHandlers.js";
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
		const isOnline = !!room;
		console.log(io.sockets.adapter.rooms);
        console.log("friendId:", friendId);
        console.log("room:", room);
		console.log(`Friend ID: ${friendId}, Is Online: ${isOnline}`);
        const user = await userModel.findById(friendId).select("lastSeen");
        return res.status(200).json({ success: true, friendId, isOnline, lastSeen: isOnline ? null : user?.lastSeen || null });      		
	} catch (error) {
		console.error("Error fetching online status:", error);
		return res.status(500).json({
			success: false,
			message: "Failed to fetch online status",
		});
	}
});

export {  getOnlineStatus };
