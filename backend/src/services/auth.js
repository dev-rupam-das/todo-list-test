import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { connectMongoDB } from "../../config/mongodb.js";
import User from "../models/User.js";

const encoder = new TextEncoder();

function getJwtSecret() {
  const secret = process.env.JWT_SECRET || process.env.AUTH_SECRET;

  if (!secret) {
    throw new Error("Missing JWT_SECRET. Add it to your environment before using authentication.");
  }

  return encoder.encode(secret);
}

function normalizeUser(user) {
  if (!user) {
    return null;
  }

  return {
    id: user._id.toString(),
    username: user.username,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password, hashedPassword) {
  return bcrypt.compare(password, hashedPassword);
}

export async function createSessionToken(user) {
  return new SignJWT({
    role: user.role,
    username: user.username,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user._id.toString())
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function createSocketAccessToken(user) {
  return new SignJWT({
    role: user.role,
    username: user.username,
    tokenType: "socket",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id || user._id.toString())
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(getJwtSecret());
}

export async function verifySessionToken(token) {
  const { payload } = await jwtVerify(token, getJwtSecret());
  return payload;
}

export async function authenticateCredentials(username, password) {
  await connectMongoDB();

  const normalizedUsername = username.trim().toLowerCase();
  const user = await User.findOne({ username: normalizedUsername }).select("+password");

  if (!user || !user.isActive) {
    return null;
  }

  const isValidPassword = await verifyPassword(password, user.password);

  if (!isValidPassword) {
    return null;
  }

  return user;
}

export function buildSessionUser(user) {
  return {
    _id: user._id,
    username: user.username,
    role: user.role,
  };
}

export function sanitizeUserDocument(user) {
  return normalizeUser(user);
}
