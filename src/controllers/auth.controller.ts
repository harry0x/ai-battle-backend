import type { Request, Response } from "express";
import {
  registerUser,
  loginUser,
  refreshAccessToken,
  logoutUser,
  getUserProfile,
} from "../services/auth.service.js";
import { sendSuccess, sendError } from "../utils/apiResponse.js";
import env from "../config/env.js";

/** Cookie options for the refresh token */
const REFRESH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: env.NODE_ENV === "production" ? ("strict" as const) : ("lax" as const),
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  path: "/",
};

/**
 * POST /api/auth/register
 */
export async function register(req: Request, res: Response): Promise<void> {
  try {
    const { name, email, password } = req.body;
    const ipAddress = req.ip;
    const userAgent = req.get("User-Agent");

    const { user, accessToken, refreshToken } = await registerUser(
      name,
      email,
      password,
      ipAddress,
      userAgent
    );

    // Set refresh token in httpOnly cookie
    res.cookie("refreshToken", refreshToken, REFRESH_COOKIE_OPTIONS);

    sendSuccess(
      res,
      { user, accessToken },
      "Registration successful",
      201
    );
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    sendError(res, err.message, err.statusCode || 500, error);
  }
}

/**
 * POST /api/auth/login
 */
export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body;
    const ipAddress = req.ip;
    const userAgent = req.get("User-Agent");

    const { user, accessToken, refreshToken } = await loginUser(
      email,
      password,
      ipAddress,
      userAgent
    );

    // Set refresh token in httpOnly cookie
    res.cookie("refreshToken", refreshToken, REFRESH_COOKIE_OPTIONS);

    sendSuccess(res, { user, accessToken }, "Login successful");
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    sendError(res, err.message, err.statusCode || 500, error);
  }
}

/**
 * POST /api/auth/refresh
 */
export async function refresh(req: Request, res: Response): Promise<void> {
  try {
    const refreshTokenStr = req.cookies?.refreshToken;

    if (!refreshTokenStr) {
      sendError(res, "Refresh token not found", 401);
      return;
    }

    const ipAddress = req.ip;
    const userAgent = req.get("User-Agent");

    const { accessToken, refreshToken } = await refreshAccessToken(
      refreshTokenStr,
      ipAddress,
      userAgent
    );

    // Set new refresh token in httpOnly cookie (token rotation)
    res.cookie("refreshToken", refreshToken, REFRESH_COOKIE_OPTIONS);

    sendSuccess(res, { accessToken }, "Token refreshed successfully");
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    // Clear bad cookie
    res.clearCookie("refreshToken", { path: "/" });
    sendError(res, err.message, err.statusCode || 401, error);
  }
}

/**
 * POST /api/auth/logout
 */
export async function logout(req: Request, res: Response): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    const accessToken = authHeader?.split(" ")[1] || "";
    const refreshTokenStr = req.cookies?.refreshToken;

    await logoutUser(accessToken, refreshTokenStr);

    // Clear refresh token cookie
    res.clearCookie("refreshToken", { path: "/" });

    sendSuccess(res, null, "Logged out successfully");
  } catch (error) {
    // Always clear cookie even on error
    res.clearCookie("refreshToken", { path: "/" });
    sendSuccess(res, null, "Logged out");
  }
}

/**
 * GET /api/auth/me
 */
export async function getMe(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.user?.id;
    if (!userId) {
      sendError(res, "Not authenticated", 401);
      return;
    }

    const user = await getUserProfile(userId);
    if (!user) {
      sendError(res, "User not found", 404);
      return;
    }

    sendSuccess(res, { user }, "User profile retrieved");
  } catch (error) {
    const err = error as Error & { statusCode?: number };
    sendError(res, err.message, err.statusCode || 500, error);
  }
}
