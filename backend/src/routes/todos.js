import express from "express";
import mongoose from "mongoose";
import { apiAuthMiddleware } from "../middleware/api-auth.js";
import { buildTodoQuery, canManageTodo, canViewTodo, serializeTodo } from "../services/todos.js";
import { publishTodoMutation } from "../sockets/realtime-publisher.js";
import Todo from "../models/Todo.js";

const router = express.Router();

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

router.get("/", apiAuthMiddleware, async (req, res) => {
  try {
    const user = req.user;
    const filter = req.query.filter || "all";
    const search = req.query.search || "";
    const scope = req.query.scope || (user.role === "admin" ? "all" : "personal");

    const todos = await Todo.find(buildTodoQuery(user, { filter, search, scope }))
      .populate("ownerId", "username")
      .sort({ createdAt: -1 })
      .lean();

    res.json({
      success: true,
      data: todos.map((todo) => serializeTodo(todo, user)),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch todos." });
  }
});

router.post("/", apiAuthMiddleware, async (req, res) => {
  try {
    const user = req.user;
    const { title: rawTitle, description: rawDesc, type: rawType } = req.body;
    
    const title = rawTitle?.trim();
    const description = rawDesc?.trim() || "";
    const type = rawType === "global" ? "global" : "personal";

    if (!title) {
      return res.status(400).json({ success: false, message: "Title is required." });
    }

    const todo = await Todo.create({
      title,
      description,
      type,
      ownerId: user.id,
    });

    const populatedTodo = await Todo.findById(todo._id).populate("ownerId", "username").lean();
    const serializedTodo = serializeTodo(populatedTodo, user);

    await publishTodoMutation(serializedTodo, "created", user).catch((error) => {
      console.error("Realtime publish failed after todo create:", error.message);
    });

    res.status(201).json({ success: true, data: serializedTodo });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || "Failed to create todo." });
  }
});

router.get("/:id", apiAuthMiddleware, async (req, res) => {
  try {
    const user = req.user;
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: "Invalid todo id." });
    }

    const todo = await Todo.findById(id).populate("ownerId", "username").lean();

    if (!todo) {
      return res.status(404).json({ success: false, message: "Todo not found." });
    }

    if (!canViewTodo(user, todo)) {
      return res.status(403).json({ success: false, message: "403 Access Denied" });
    }

    res.json({ success: true, data: serializeTodo(todo, user) });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch todo." });
  }
});

router.put("/:id", apiAuthMiddleware, async (req, res) => {
  try {
    const user = req.user;
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: "Invalid todo id." });
    }

    const existingTodo = await Todo.findById(id).populate("ownerId", "username").lean();

    if (!existingTodo) {
      return res.status(404).json({ success: false, message: "Todo not found." });
    }

    if (!canManageTodo(user, existingTodo)) {
      return res.status(403).json({ success: false, message: "403 Access Denied" });
    }

    const body = req.body;
    const updateData = {};

    if (typeof body.title === "string") {
      const title = body.title.trim();
      if (!title) {
        return res.status(400).json({ success: false, message: "Title cannot be empty." });
      }
      updateData.title = title;
    }

    if (typeof body.description === "string") {
      updateData.description = body.description.trim();
    }

    if (typeof body.type === "string") {
      updateData.type = body.type === "global" ? "global" : "personal";
    }

    if (typeof body.completed === "boolean") {
      updateData.completed = body.completed;
    }

    const todo = await Todo.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    })
      .populate("ownerId", "username")
      .lean();

    const serializedTodo = serializeTodo(todo, user);

    await publishTodoMutation(serializedTodo, "updated", user).catch((error) => {
      console.error("Realtime publish failed after todo update:", error.message);
    });

    res.json({ success: true, data: serializedTodo });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || "Failed to update todo." });
  }
});

router.delete("/:id", apiAuthMiddleware, async (req, res) => {
  try {
    const user = req.user;
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({ success: false, message: "Invalid todo id." });
    }

    const existingTodo = await Todo.findById(id).populate("ownerId", "username").lean();

    if (!existingTodo) {
      return res.status(404).json({ success: false, message: "Todo not found." });
    }

    if (!canManageTodo(user, existingTodo)) {
      return res.status(403).json({ success: false, message: "403 Access Denied" });
    }

    const serializedTodo = serializeTodo(existingTodo, user);

    await Todo.findByIdAndDelete(id);

    await publishTodoMutation(serializedTodo, "deleted", user).catch((error) => {
      console.error("Realtime publish failed after todo delete:", error.message);
    });

    res.json({ success: true, message: "Todo deleted successfully." });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message || "Failed to delete todo." });
  }
});

export default router;
