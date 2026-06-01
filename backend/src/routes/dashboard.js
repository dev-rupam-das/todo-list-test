import express from "express";
import { apiAuthMiddleware, apiAdminMiddleware } from "../middleware/api-auth.js";
import { getUserDashboardData, getAdminDashboardData } from "../services/todo-service.js";

const router = express.Router();

router.get("/user", apiAuthMiddleware, async (req, res) => {
  try {
    const data = await getUserDashboardData(req.user);
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch user dashboard." });
  }
});

router.get("/admin", apiAdminMiddleware, async (req, res) => {
  try {
    const data = await getAdminDashboardData(req.user);
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch admin dashboard." });
  }
});

export default router;
