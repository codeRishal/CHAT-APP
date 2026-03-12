import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { isObjectIdOrHexString } from "mongoose";

const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000;

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
}

export function generateToken(userID, res) {
  const token = jwt.sign({ userID: String(userID) }, process.env.JWT_SECRET, {
    expiresIn: SESSION_DURATION / 1000,
    jwtid: randomUUID(),
  });
  res.cookie("jwt", token, { ...cookieOptions(), maxAge: SESSION_DURATION });
}

export function readSession(token) {
  if (typeof token !== "string") return null;

  try {
    const session = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    if (!isObjectIdOrHexString(session.userID) || typeof session.exp !== "number") return null;
    return session;
  } catch {
    return null;
  }
}

export function clearSession(res) {
  res.clearCookie("jwt", cookieOptions());
}
