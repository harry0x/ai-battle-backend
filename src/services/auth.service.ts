import bcrypt from "bcrypt";
import env from "../config/env.js";
import User, { type IUser } from "../models/User.js";
import {
  generateTokenPair,
  createSession,
  blacklistToken,
  verifyRefreshToken,
  isTokenBlacklisted,
  getRemainingTTL,
  verifyAccessToken,
} from "./token.service.js";
import type mongoose from "mongoose";

interface AuthResult {
  user: IUser;
  accessToken: string;
  refreshToken: string;
}

/**
 * Register a new user and return tokens.
 */
export async function registerUser(
  name: string,
  email: string,
  password: string,
  ipAddress?: string,
  userAgent?: string
): Promise<AuthResult> {
  // Check if user already exists
  const existing = await User.findOne({ email }).lean();
  if (existing) {
    throw Object.assign(new Error("Email already registered"), { statusCode: 409 });
  }

  // Hash password
  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);

  // Create user
  const user = await User.create({ name, email, passwordHash });

  // Generate tokens
  const { accessToken, refreshToken, accessJti, refreshJti } = generateTokenPair(
    user._id.toString()
  );

  // Store sessions
  await Promise.all([
    createSession(user._id as mongoose.Types.ObjectId, accessJti, "access", env.JWT_ACCESS_EXPIRY, ipAddress, userAgent),
    createSession(user._id as mongoose.Types.ObjectId, refreshJti, "refresh", env.JWT_REFRESH_EXPIRY, ipAddress, userAgent),
  ]);

  return { user, accessToken, refreshToken };
}

/**
 * Login a user with email and password, return tokens.
 */
export async function loginUser(
  email: string,
  password: string,
  ipAddress?: string,
  userAgent?: string
): Promise<AuthResult> {
  // Find user (include passwordHash for comparison)
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user) {
    throw Object.assign(new Error("Invalid email or password"), { statusCode: 401 });
  }

  // Compare password
  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw Object.assign(new Error("Invalid email or password"), { statusCode: 401 });
  }

  // Generate tokens
  const { accessToken, refreshToken, accessJti, refreshJti } = generateTokenPair(
    user._id.toString()
  );

  // Store sessions
  await Promise.all([
    createSession(user._id as mongoose.Types.ObjectId, accessJti, "access", env.JWT_ACCESS_EXPIRY, ipAddress, userAgent),
    createSession(user._id as mongoose.Types.ObjectId, refreshJti, "refresh", env.JWT_REFRESH_EXPIRY, ipAddress, userAgent),
  ]);

  return { user, accessToken, refreshToken };
}

/**
 * Refresh the access token using a valid refresh token.
 * Implements token rotation — old refresh token is blacklisted.
 */
export async function refreshAccessToken(
  refreshTokenStr: string,
  ipAddress?: string,
  userAgent?: string
): Promise<{ accessToken: string; refreshToken: string }> {
  // Verify refresh token
  let payload;
  try {
    payload = verifyRefreshToken(refreshTokenStr);
  } catch {
    throw Object.assign(new Error("Invalid or expired refresh token"), { statusCode: 401 });
  }

  // Check if blacklisted
  const blacklisted = await isTokenBlacklisted(payload.jti);
  if (blacklisted) {
    throw Object.assign(new Error("Refresh token has been revoked"), { statusCode: 401 });
  }

  // Blacklist old refresh token (token rotation)
  const remainingTTL = getRemainingTTL(payload);
  await blacklistToken(payload.jti, remainingTTL);

  // Find user
  const user = await User.findById(payload.sub).lean();
  if (!user) {
    throw Object.assign(new Error("User not found"), { statusCode: 401 });
  }

  // Generate new token pair
  const { accessToken, refreshToken, accessJti, refreshJti } = generateTokenPair(payload.sub);

  // Store new sessions
  const userId = user._id as mongoose.Types.ObjectId;
  await Promise.all([
    createSession(userId, accessJti, "access", env.JWT_ACCESS_EXPIRY, ipAddress, userAgent),
    createSession(userId, refreshJti, "refresh", env.JWT_REFRESH_EXPIRY, ipAddress, userAgent),
  ]);

  return { accessToken, refreshToken };
}

/**
 * Logout a user by blacklisting their current tokens.
 */
export async function logoutUser(
  accessTokenStr: string,
  refreshTokenStr?: string
): Promise<void> {
  // Blacklist access token
  try {
    const accessPayload = verifyAccessToken(accessTokenStr);
    const remainingTTL = getRemainingTTL(accessPayload);
    await blacklistToken(accessPayload.jti, remainingTTL);
  } catch {
    // Token may be expired, that's fine
  }

  // Blacklist refresh token if provided
  if (refreshTokenStr) {
    try {
      const refreshPayload = verifyRefreshToken(refreshTokenStr);
      const remainingTTL = getRemainingTTL(refreshPayload);
      await blacklistToken(refreshPayload.jti, remainingTTL);
    } catch {
      // Token may be expired, that's fine
    }
  }
}

/**
 * Get user profile by ID (excludes password).
 */
export async function getUserProfile(userId: string): Promise<IUser | null> {
  return User.findById(userId).lean() as Promise<IUser | null>;
}
