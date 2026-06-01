import express from "express";
import { authenticateCredentials, buildSessionUser, createSessionToken, sanitizeUserDocument, createSocketAccessToken } from "../services/auth.js";
import { apiAuthMiddleware } from "../middleware/api-auth.js";

const router = express.Router();
const SESSION_COOKIE_NAME = "todo-session";

router.post("/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: "Username and password are required." });
    }

    const user = await authenticateCredentials(username, password);
    if (!user) {
      return res.status(401).json({ success: false, message: "Invalid credentials." });
    }

    const token = await createSessionToken(buildSessionUser(user));
    res.cookie(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7 * 1000,
    });

    res.json({
      success: true,
      data: {
        user: sanitizeUserDocument(user),
        redirectTo: user.role === "admin" ? "/admin/dashboard" : "/dashboard",
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || "Login failed." });
  }
});

router.post("/logout", (req, res) => {
  res.clearCookie(SESSION_COOKIE_NAME);
  res.json({ success: true, message: "Logged out successfully." });
});

router.get("/me", apiAuthMiddleware, (req, res) => {
  res.json({ success: true, data: req.user });
});

router.post("/socket-token", apiAuthMiddleware, async (req, res) => {
  try {
    const token = await createSocketAccessToken(req.user);
    res.json({ success: true, data: { token } });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to generate socket token." });
  }
});

export default router;
