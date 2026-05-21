import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    receiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    content: {
      type: String, // text message
      default: "",
    },
    image: {
      type: String, // URL if message is a photo
      default: "",
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    deletedBySender: {
      type: Boolean,
      default: false,
    },
    deletedByReceiver: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

// #indexes for faster querying - optimized for getLatestVisibleMessageForUser $or query
messageSchema.index({ sender: 1, receiver: 1, deletedBySender: 1, createdAt: -1 });
messageSchema.index({ sender: 1, receiver: 1, deletedByReceiver: 1, createdAt: -1 });

export default mongoose.model("Message", messageSchema);
