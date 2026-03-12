import User from "../models/user.models.js";
import { readSession } from "../lib/utils.js";

export async function requireUser(req, res, next) {
  const session = readSession(req.cookies.jwt);
  const user = session && await User.findById(session.userID).select("-password");

  if (!user) return res.status(401).json({ message: "Sign in to continue." });

  req.user = user;
  next();
}
