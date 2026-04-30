import type { Request, Response, NextFunction } from "express";
import { checkRateLimit } from "../services/cache.service.js";
import { sendError } from "../utils/apiResponse.js";
import env from "../config/env.js";

/**
 * Rate limiting middleware using Redis sliding window.
 * Limits requests per user (authenticated) or per IP (unauthenticated).
 */
export function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
  const identifier = req.user?.id || req.ip || "unknown";
  const windowMs = env.RATE_LIMIT_WINDOW_MS;
  const maxRequests = env.RATE_LIMIT_MAX;

  checkRateLimit(identifier, windowMs, maxRequests)
    .then(({ allowed, remaining, resetMs }) => {
      // Set rate limit headers
      res.set("X-RateLimit-Limit", maxRequests.toString());
      res.set("X-RateLimit-Remaining", remaining.toString());
      res.set("X-RateLimit-Reset", Math.ceil(resetMs / 1000).toString());

      if (!allowed) {
        sendError(res, "Too many requests. Please try again later.", 429);
        return;
      }

      next();
    })
    .catch(() => {
      // On error, allow the request (graceful degradation)
      next();
    });
}
