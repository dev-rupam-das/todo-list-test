import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { Server } from "socket.io";
import { REALTIME_EVENTS, REALTIME_ROOMS } from "./events.js";

let ioInstance;

export function getIO() {
  return ioInstance;
}

export function emitToRooms(rooms, eventName, data) {
  if (!ioInstance) return;
  const uniqueRooms = [...new Set(rooms.filter(Boolean))];

  uniqueRooms.forEach((room) => {
    ioInstance.to(room).emit(eventName, data);
  });
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET || process.env.AUTH_SECRET;
  if (!secret) throw new Error("Missing JWT_SECRET for socket server.");
  return secret;
}

function getAllowedOrigins() {
  return (process.env.SOCKET_ALLOWED_ORIGINS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

function createUserModel() {
  const schema = new mongoose.Schema(
    {
      username: String,
      password: String,
      role: String,
      isActive: Boolean,
    },
    { timestamps: true, versionKey: false }
  );
  return mongoose.models.User || mongoose.model("User", schema);
}

function createTodoModel() {
  const schema = new mongoose.Schema(
    {
      title: String,
      description: String,
      ownerId: mongoose.Schema.Types.ObjectId,
      type: String,
      completed: Boolean,
    },
    { timestamps: true, versionKey: false }
  );
  return mongoose.models.Todo || mongoose.model("Todo", schema);
}

async function ensureMongoConnection() {
  if (mongoose.connection.readyState === 1) return;
  if (!process.env.MONGODB_URI) throw new Error("Missing MONGODB_URI for socket server.");

  await mongoose.connect(process.env.MONGODB_URI, {
    dbName: process.env.MONGODB_DB_NAME || undefined,
    serverSelectionTimeoutMS: 10000,
  });
}

async function attachChangeStream(io) {
  if (process.env.MONGODB_ENABLE_CHANGE_STREAMS !== "true") return;

  await ensureMongoConnection();
  const Todo = createTodoModel();

  const stream = Todo.watch([], { fullDocument: "updateLookup" });

  stream.on("change", (change) => {
    const fullDocument = change.fullDocument;

    if (!fullDocument) {
      emitToRooms([REALTIME_ROOMS.GLOBAL, REALTIME_ROOMS.ADMINS], REALTIME_EVENTS.TODOS_RESYNC_REQUIRED, {
        reason: `change-stream-${change.operationType}`,
        occurredAt: new Date().toISOString(),
      });
      return;
    }

    const rooms =
      fullDocument.type === "global"
        ? [REALTIME_ROOMS.GLOBAL]
        : [REALTIME_ROOMS.user(fullDocument.ownerId?.toString()), REALTIME_ROOMS.ADMINS];

    emitToRooms(rooms, REALTIME_EVENTS.TODOS_RESYNC_REQUIRED, {
      reason: `change-stream-${change.operationType}`,
      occurredAt: new Date().toISOString(),
    });
  });

  stream.on("error", (error) => {
    console.error("MongoDB change stream error:", error.message);
  });
}

async function authenticateSocket(socket) {
  const token =
    socket.handshake.auth?.token ||
    socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, "");

  if (!token) throw new Error("Missing socket token.");

  const payload = jwt.verify(token, getJwtSecret());
  if (payload.tokenType !== "socket") throw new Error("Invalid socket token type.");

  await ensureMongoConnection();
  const User = createUserModel();
  const user = await User.findById(payload.sub).lean();

  if (!user || !user.isActive) throw new Error("Socket user is not active.");

  return {
    id: user._id.toString(),
    username: user.username,
    role: user.role,
  };
}

export function initSocketServer(httpServer) {
  const allowedOrigins = getAllowedOrigins();
  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins.length ? allowedOrigins : true,
      credentials: true,
    },
  });
  
  ioInstance = io;

  io.use(async (socket, next) => {
    try {
      socket.data.user = await authenticateSocket(socket);
      next();
    } catch (error) {
      next(error);
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user;
    socket.join(REALTIME_ROOMS.user(user.id));
    socket.join(REALTIME_ROOMS.GLOBAL);
    if (user.role === "admin") {
      socket.join(REALTIME_ROOMS.ADMINS);
    }
  });

  attachChangeStream(io).catch((error) => {
    console.error("Realtime change stream setup failed:", error.message);
  });

  return io;
}
