import express from "express";
import mongoose from "mongoose";
import { apiAdminMiddleware } from "../middleware/api-auth.js";
import { hashPassword, sanitizeUserDocument } from "../services/auth.js";
import User from "../models/User.js";
import Todo from "../models/Todo.js";

const router = express.Router();

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function normalizeRole(role) {
  return role === "admin" ? "admin" : "user";
}

router.get("/", apiAdminMiddleware, async (req, res) => {
  try {
    const users = await User.find({}).sort({ createdAt: -1 }).lean();
    res.json({
      success: true,
      data: users.map((user) => sanitizeUserDocument(user)),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch users." });
  }
});

router.post("/", apiAdminMiddleware, async (req, res) => {
  try {
    const { username: rawUsername, password, role: rawRole, isActive } = req.body;
    const username = rawUsername?.trim().toLowerCase() || "";
    const role = normalizeRole(rawRole);

    if (username.length < 3) {
      return res.status(400).json({ success: false, message: "Username must be at least 3 characters." });
    }

    if (!password || password.length < 8) {
      return res.status(400).json({ success: false, message: "Password must be at least 8 characters." });
    }

    const existingUser = await User.findOne({ username }).lean();
    if (existingUser) {
      return res.status(409).json({ success: false, message: "Username is already taken." });
    }

    const hashedPassword = await hashPassword(password);
    const user = await User.create({
      username,
      password: hashedPassword,
      role,
      isActive: isActive ?? true,
    });

    res.status(201).json({ success: true, data: sanitizeUserDocument(user) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || "Failed to create user." });
  }
});

router.put("/:id", apiAdminMiddleware, async (req, res) => {
  try {
    const currentUser = req.user;
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: "Invalid user id." });
    }

    const body = req.body;
    const updateData = {};

    if (typeof body.username === "string") {
      const username = body.username.trim().toLowerCase();
      if (username.length < 3) {
        return res.status(400).json({ success: false, message: "Username must be at least 3 characters." });
      }

      const duplicate = await User.findOne({ username, _id: { $ne: id } }).lean();
      if (duplicate) {
        return res.status(409).json({ success: false, message: "Username is already taken." });
      }
      updateData.username = username;
    }

    if (typeof body.role === "string") {
      updateData.role = normalizeRole(body.role);
    }

    if (typeof body.isActive === "boolean") {
      updateData.isActive = body.isActive;
    }

    if (typeof body.password === "string" && body.password.trim()) {
      if (body.password.length < 8) {
        return res.status(400).json({ success: false, message: "Password must be at least 8 characters." });
      }
      updateData.password = await hashPassword(body.password);
    }

    if (currentUser.id === id && updateData.isActive === false) {
      return res.status(400).json({ success: false, message: "You cannot deactivate your own account." });
    }

    const user = await User.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    }).lean();

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    res.json({ success: true, data: sanitizeUserDocument(user) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || "Failed to update user." });
  }
});

router.delete("/:id", apiAdminMiddleware, async (req, res) => {
  try {
    const currentUser = req.user;
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: "Invalid user id." });
    }

    if (currentUser.id === id) {
      return res.status(400).json({ success: false, message: "You cannot delete your own account." });
    }

    const user = await User.findByIdAndDelete(id).lean();
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    await Todo.deleteMany({ ownerId: id });
    res.json({ success: true, message: "User deleted successfully." });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || "Failed to delete user." });
  }
});

export default router;
