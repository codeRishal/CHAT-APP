import "dotenv/config";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import express from "express";
import { connectDB } from "./lib/db.js";
import { startSockets } from "./lib/socket.js";
import User from "./models/user.models.js";
import Message from "./models/message.model.js";
import authRoutes from "./routes/auth.routes.js";
import messageRoutes from "./routes/message.routes.js";

const app = express();
const server = createServer(app);
const port = Number(process.env.PORT || 5000);

app.disable("x-powered-by");
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.get("/api/health", (req, res) => res.json({ status: "ok" }));
app.use("/api", express.json({ limit: "7mb" }));
app.use("/api/auth", authRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api", (req, res) => res.status(404).json({ message: "Route not found." }));

const frontend = fileURLToPath(new URL("../../frontend/dist/", import.meta.url));
if (process.env.NODE_ENV === "production" && existsSync(frontend)) {
  app.use(express.static(frontend));
  app.get("/{*path}", (req, res) => res.sendFile("index.html", { root: frontend }));
}

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid JSON request." });
  if (error.status === 413) return res.status(413).json({ message: "The request is too large." });
  if ([400, 502, 503].includes(error.status)) return res.status(error.status).json({ message: error.message });
  console.error("Chat API error:", error.name);
  res.status(500).json({ message: "Something went wrong. Try again." });
});

startSockets(server, app);

try {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is required.");
  if (!process.env.MONGODB_URL) throw new Error("MONGODB_URL is required.");
  await connectDB();
  await Promise.all([User.init(), Message.init()]);
  server.listen(port, () => console.log(`Chat server listening on port ${server.address().port}`));
} catch (error) {
  console.error("Chat server could not start:", error instanceof Error && error.message.endsWith(" is required.") ? error.message : error.name);
  process.exitCode = 1;
  server.close();
  await User.db.close();
}
