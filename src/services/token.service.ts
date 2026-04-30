import jwt, { type SignOptions } from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import env from "../config/env.js";
import redis, { isRedisReady } from "../config/redis.js";
import Session from "../models/Session.js";
import type mongoose from "mongoose";

interface TokenPayload {
  sub: string;
  jti: string;
  iat: number;
  exp: number;
}

interface TokenPair {
  accessToken: string;
  refreshToken: string;
  accessJti: string;
  refreshJti: string;
}

/**
 * Parse a duration string like '15m' or '7d' into seconds.
 */
function parseDurationToSeconds(duration: string): number {
  const match = duration.match(/^(\d+)(s|m|h|d)$/);
  if (!match) return 900; // default 15 min
  const value = parseInt(match[1]!, 10);
  const unit = match[2];
  switch (unit) {
    case "s": return value;
    case "m": return value * 60;
    case "h": return value * 3600;
    case "d": return value * 86400;
    default: return 900;
  }
}

/**
 * Generate an access + refresh token pair for a user.
 */
export function generateTokenPair(userId: string): TokenPair {
  const accessJti = uuidv4();
  const refreshJti = uuidv4();

  const accessOptions: SignOptions = {
    expiresIn: parseDurationToSeconds(env.JWT_ACCESS_EXPIRY),
  };

  const refreshOptions: SignOptions = {
    expiresIn: parseDurationToSeconds(env.JWT_REFRESH_EXPIRY),
  };

  const accessToken = jwt.sign(
    { sub: userId, jti: accessJti },
    env.JWT_SECRET,
    accessOptions
  );

  const refreshToken = jwt.sign(
    { sub: userId, jti: refreshJti },
    env.JWT_REFRESH_SECRET,
    refreshOptions
  );

  return { accessToken, refreshToken, accessJti, refreshJti };
}

/**
 * Verify an access token and return its payload.
 */
export function verifyAccessToken(token: string): TokenPayload {
  return jwt.verify(token, env.JWT_SECRET) as TokenPayload;
}

/**
 * Verify a refresh token and return its payload.
 */
export function verifyRefreshToken(token: string): TokenPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as TokenPayload;
}

/**
 * Store a session record in MongoDB for a token.
 */
export async function createSession(
  userId: mongoose.Types.ObjectId,
  jti: string,
  tokenType: "access" | "refresh",
  durationStr: string,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  const durationSeconds = parseDurationToSeconds(durationStr);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + durationSeconds * 1000);

  await Session.create({
    userId,
    jti,
    tokenType,
    issuedAt: now,
    expiresAt,
    isBlacklisted: false,
    ipAddress: ipAddress || "",
    userAgent: userAgent || "",
  });
}

/**
 * Blacklist a token by its jti.
 * Adds to Redis (fast O(1) lookup) and marks in DB.
 */
export async function blacklistToken(jti: string, remainingTTL?: number): Promise<void> {
  // Mark in DB
  await Session.updateOne({ jti }, { isBlacklisted: true });

  // Add to Redis blacklist with TTL
  if (isRedisReady()) {
    const ttl = remainingTTL ?? 900; // default 15 min
    await redis.set(`blacklist:${jti}`, "1", "EX", ttl);
  }
}

/**
 * Check if a token's jti is blacklisted.
 * Checks Redis first (O(1)), falls back to DB.
 */
export async function isTokenBlacklisted(jti: string): Promise<boolean> {
  // Check Redis first
  if (isRedisReady()) {
    const result = await redis.get(`blacklist:${jti}`);
    if (result === "1") return true;
  }

  // Fallback to DB
  const session = await Session.findOne({ jti, isBlacklisted: true }).lean();
  return !!session;
}

/**
 * Blacklist all active sessions for a user (e.g., on password change).
 */
export async function blacklistAllUserSessions(userId: string): Promise<void> {
  const sessions = await Session.find({
    userId,
    isBlacklisted: false,
    expiresAt: { $gt: new Date() },
  }).lean();

  for (const session of sessions) {
    const remainingTTL = Math.max(
      0,
      Math.floor((session.expiresAt.getTime() - Date.now()) / 1000)
    );
    await blacklistToken(session.jti, remainingTTL);
  }
}

/**
 * Calculate remaining TTL in seconds for a JWT payload.
 */
export function getRemainingTTL(payload: TokenPayload): number {
  const now = Math.floor(Date.now() / 1000);
  return Math.max(0, payload.exp - now);
}
