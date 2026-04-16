import cookieParser from "cookie-parser";
import { Server } from "socket.io";
import { readSession } from "./utils.js";
import User from "../models/user.models.js";

function allowOrigin(req, callback) {
  const { origin, host } = req.headers;
  if (!origin) return callback(null, true);
  if (process.env.APP_ORIGIN) return callback(null, origin === process.env.APP_ORIGIN);

  try {
    const url = new URL(origin);
    callback(null, ["http:", "https:"].includes(url.protocol) && url.host === host);
  } catch {
    callback(null, false);
  }
}

export function startSockets(server, app) {
  const io = new Server(server, { allowRequest: allowOrigin });
  const online = new Map();

  io.engine.use(cookieParser());
  io.use(async (socket, next) => {
    const token = socket.request.cookies?.jwt;
    const session = readSession(token);

    try {
      if (!session || !await User.exists({ _id: session.userID })) return next(new Error("Sign in to continue."));
      socket.data.session = session;
      socket.data.token = token;
      next();
    } catch {
      next(new Error("The chat server is unavailable."));
    }
  });

  io.on("connection", socket => {
    const { userID, exp } = socket.data.session;
    const userRoom = `user:${userID}`;
    socket.join([userRoom, `session:${socket.data.token}`]);
    const timer = setTimeout(() => socket.disconnect(true), Math.max(0, exp * 1000 - Date.now()));
    const count = online.get(userID) ?? 0;
    online.set(userID, count + 1);
    if (count === 0) io.emit("presence", [...online.keys()]);
    else socket.emit("presence", [...online.keys()]);

    socket.on("disconnect", () => {
      clearTimeout(timer);
      const remaining = online.get(userID) - 1;
      if (remaining > 0) online.set(userID, remaining);
      else {
        online.delete(userID);
        io.emit("presence", [...online.keys()]);
      }
    });
  });

  app.set("disconnectSession", token => {
    if (typeof token === "string") io.in(`session:${token}`).disconnectSockets(true);
  });
  app.set("broadcastProfile", user => io.emit("profile", user));
  app.set("broadcastMessage", message => {
    io.to([`user:${message.senderId}`, `user:${message.recipientId}`]).emit("message", message);
  });
}
