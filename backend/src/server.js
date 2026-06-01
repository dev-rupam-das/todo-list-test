import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { createServer } from "http";
import { initSocketServer } from "./sockets/socketServer.js";
import { connectMongoDB } from "../config/mongodb.js";
import { apiAuthMiddleware } from "./middleware/api-auth.js";
import authRoutes from "./routes/auth.js";
import todosRoutes from "./routes/todos.js";
import usersRoutes from "./routes/users.js";
import dashboardRoutes from "./routes/dashboard.js";

const app = express();
const httpServer = createServer(app);

app.use(cors({
  origin: process.env.SOCKET_ALLOWED_ORIGINS || "http://localhost:3000",
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());

// Initialize MongoDB
connectMongoDB().then(() => {
  console.log("Connected to MongoDB");
}).catch(err => {
  console.error("MongoDB connection error:", err);
});

// Initialize Socket.IO
initSocketServer(httpServer);

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/todos", todosRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/dashboard", dashboardRoutes);

const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);
});
