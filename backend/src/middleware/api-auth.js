import { connectMongoDB } from "../../config/mongodb.js";
import User from "../models/User.js";
import { verifySessionToken } from "../services/auth.js";

const SESSION_COOKIE_NAME = "todo-session";

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function requireApiUser(req, res, next, adminOnly = false) {
  try {
    const token = req.cookies[SESSION_COOKIE_NAME];

    if (!token) {
      throw new ApiError("Authentication required.", 401);
    }

    let payload;
    try {
      payload = await verifySessionToken(token);
    } catch {
      throw new ApiError("Invalid session.", 401);
    }

    await connectMongoDB();

    const user = await User.findById(payload.sub).lean();

    if (!user) {
      throw new ApiError("User not found.", 401);
    }

    if (!user.isActive) {
      throw new ApiError("Account is inactive.", 403);
    }

    if (adminOnly && user.role !== "admin") {
      throw new ApiError("403 Access Denied", 403);
    }

    req.user = {
      id: user._id.toString(),
      username: user.username,
      role: user.role,
      isActive: user.isActive,
    };
    next();
  } catch (error) {
    res.status(error.status || 500).json({ success: false, message: error.message || "Internal server error" });
  }
}

export function apiAuthMiddleware(req, res, next) {
  requireApiUser(req, res, next, false);
}

export function apiAdminMiddleware(req, res, next) {
  requireApiUser(req, res, next, true);
}
