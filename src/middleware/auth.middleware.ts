import type { Request, Response, NextFunction } from "express";
import { verifyAccessToken, isTokenBlacklisted } from "../services/token.service.js";
import { sendError } from "../utils/apiResponse.js";

/**
 * Express middleware to verify JWT access token.
 * Checks Authorization header, verifies token, checks blacklist.
 * Attaches user info to req.user on success.
 */
export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    sendError(res, "Access token required", 401);
    return;
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    sendError(res, "Access token required", 401);
    return;
  }

  try {
    const payload = verifyAccessToken(token);

    // Check blacklist asynchronously
    isTokenBlacklisted(payload.jti)
      .then((blacklisted) => {
        if (blacklisted) {
          sendError(res, "Token has been revoked", 401);
          return;
        }

        // Attach user info to request
        (req as Request & { user: { id: string; jti: string } }).user = {
          id: payload.sub,
          jti: payload.jti,
        };

        next();
      })
      .catch(() => {
        sendError(res, "Authentication failed", 401);
      });
  } catch (error) {
    if ((error as Error).name === "TokenExpiredError") {
      sendError(res, "Access token expired", 401);
      return;
    }
    sendError(res, "Invalid access token", 401);
  }
}

/**
 * Type augmentation for Express Request to include user.
 */
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        jti: string;
      };
    }
  }
}
