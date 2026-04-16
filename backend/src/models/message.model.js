import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  text: { type: String, maxlength: 2000, default: "" },
  image: { type: String, default: "" },
}, { timestamps: true });

messageSchema.index({ senderId: 1, recipientId: 1, _id: -1 });
messageSchema.index({ recipientId: 1, _id: -1 });

export default mongoose.model("Message", messageSchema);
