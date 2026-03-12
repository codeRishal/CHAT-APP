import { Router } from "express";
import cookieParser from "cookie-parser";
import { checkAuth, login, logout, signup, updateProfile } from "../controllers/auth.controller.js";
import { requireUser } from "../middleware/auth.js";

const router = Router();

router.use(cookieParser());
router.post("/signup", signup);
router.post("/login", login);
router.post("/logout", logout);
router.get("/check", requireUser, checkAuth);
router.patch("/profile", requireUser, updateProfile);

export default router;
