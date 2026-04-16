import { Router } from "express";
import cookieParser from "cookie-parser";
import { isObjectIdOrHexString } from "mongoose";
import { requireUser } from "../middleware/auth.js";
import { uploadImage } from "../lib/uploads.js";
import User from "../models/user.models.js";
import Message from "../models/message.model.js";

const PAGE_SIZE = 30;
const router = Router();
router.use(cookieParser(), requireUser);

router.get("/contacts", async (req, res) => {
  const userId = req.user._id;
  const [contacts, recentMessages] = await Promise.all([
    User.find({ _id: { $ne: userId } }).select("fullName profilePic").sort({ fullName: 1 }).lean(),
    Message.aggregate([
      { $match: { $or: [{ senderId: userId }, { recipientId: userId }] } },
      { $sort: { _id: -1 } },
      {
        $group: {
          _id: { $cond: [{ $eq: ["$senderId", userId] }, "$recipientId", "$senderId"] },
          latest: { $first: { _id: "$_id", text: "$text", image: "$image", createdAt: "$createdAt" } },
        },
      },
    ]),
  ]);
  const recent = new Map(recentMessages.map(({ _id, latest }) => [String(_id), latest]));
  res.json(contacts.map(contact => ({ ...contact, latest: recent.get(String(contact._id)) ?? null })));
});

router.use("/:contactId", async (req, res, next) => {
  const { contactId } = req.params;
  if (!isObjectIdOrHexString(contactId) || req.user._id.equals(contactId)) {
    return res.status(400).json({ message: "Choose another account to start a conversation." });
  }

  const contact = await User.findById(contactId).select("_id").lean();
  if (!contact) return res.status(404).json({ message: "Contact not found." });

  req.contactId = contact._id;
  next();
});

router.get("/:contactId", async (req, res) => {
  const { before, after } = req.query;
  if ((before !== undefined && !isObjectIdOrHexString(before)) ||
      (after !== undefined && !isObjectIdOrHexString(after)) || (before && after)) {
    return res.status(400).json({ message: "Invalid conversation cursor." });
  }

  const userId = req.user._id;
  const contactId = req.contactId;
  const filter = {
    $or: [{ senderId: userId, recipientId: contactId }, { senderId: contactId, recipientId: userId }],
  };
  if (before) filter._id = { $lt: before };
  if (after) filter._id = { $gt: after };

  const results = await Message.find(filter).sort({ _id: after ? 1 : -1 }).limit(PAGE_SIZE + 1).lean();
  const hasMore = results.length > PAGE_SIZE;
  const messages = results.slice(0, PAGE_SIZE);
  if (!after) messages.reverse();
  res.json({ messages, hasMore });
});

router.post("/:contactId", async (req, res) => {
  const { text = "", image } = req.body ?? {};
  if (typeof text !== "string" || text.trim().length > 2000 || (!text.trim() && !image)) {
    return res.status(400).json({ message: "Enter a message of up to 2,000 characters or add an image." });
  }

  const message = await Message.create({
    senderId: req.user._id,
    recipientId: req.contactId,
    text: text.trim(),
    image: image === undefined ? "" : await uploadImage(image),
  });
  req.app.get("broadcastMessage")(message);
  res.status(201).json(message);
});

export default router;
