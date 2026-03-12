import bcrypt from "bcryptjs";
import { clearSession, generateToken } from "../lib/utils.js";
import { uploadImage, uploadsEnabled } from "../lib/uploads.js";
import User from "../models/user.models.js";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function profile(user) {
  return {
    _id: user._id,
    fullName: user.fullName,
    email: user.email,
    profilePic: user.profilePic,
    uploadsEnabled: uploadsEnabled(),
  };
}

function findByEmail(email) {
  return User.findOne({ email }).collation({ locale: "en", strength: 2 });
}

export async function signup(req, res) {
  const { fullName, email, password } = req.body ?? {};
  const name = typeof fullName === "string" ? fullName.trim() : "";
  const normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (!name || name.length > 80 || !EMAIL.test(normalizedEmail) || normalizedEmail.length > 254) {
    return res.status(400).json({ message: "Enter a name of up to 80 characters and a valid email address." });
  }
  if (typeof password !== "string" || password.length < 6 || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: "Use at least 6 characters and at most 72 bytes for your password." });
  }
  if (await findByEmail(normalizedEmail)) {
    return res.status(409).json({ message: "Email already exists." });
  }

  let user;
  try {
    user = await User.create({ fullName: name, email: normalizedEmail, password: await bcrypt.hash(password, 10) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "Email already exists." });
    throw error;
  }

  generateToken(user._id, res);
  res.status(201).json(profile(user));
}

export async function login(req, res) {
  const { email, password } = req.body ?? {};
  if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
    return res.status(400).json({ message: "Enter your email and password." });
  }

  const address = email.trim();
  const user = await User.findOne({ email: address }) ?? await findByEmail(address);
  if (!user || !await bcrypt.compare(password, user.password)) {
    return res.status(401).json({ message: "Email or password is incorrect." });
  }

  generateToken(user._id, res);
  res.json(profile(user));
}

export function logout(req, res) {
  req.app.get("disconnectSession")?.(req.cookies.jwt);
  clearSession(res);
  res.status(204).end();
}

export function checkAuth(req, res) {
  res.json(profile(req.user));
}

export async function updateProfile(req, res) {
  const { fullName, image } = req.body ?? {};
  const name = typeof fullName === "string" ? fullName.trim() : "";
  if (!name || name.length > 80) {
    return res.status(400).json({ message: "Enter a name of up to 80 characters." });
  }

  req.user.fullName = name;
  if (image === null) req.user.profilePic = "";
  else if (image !== undefined) req.user.profilePic = await uploadImage(image);

  await req.user.save();
  req.app.get("broadcastProfile")?.({ _id: req.user._id, fullName: req.user.fullName, profilePic: req.user.profilePic });
  res.json(profile(req.user));
}
