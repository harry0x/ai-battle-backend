import type { Request, Response, NextFunction } from "express";
import { sendError } from "../utils/apiResponse.js";

interface AppError extends Error {
  statusCode?: number;
  code?: number;
}

/**
 * Global error handler middleware.
 * Catches all unhandled errors and returns a standard JSON response.
 */
export function errorHandler(
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error("❌ Error:", err.message);

  // Mongoose validation error
  if (err.name === "ValidationError") {
    sendError(res, err.message, 400, err);
    return;
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    sendError(res, "Duplicate entry. This resource already exists.", 409, err);
    return;
  }

  // Mongoose cast error (invalid ObjectId)
  if (err.name === "CastError") {
    sendError(res, "Invalid ID format", 400, err);
    return;
  }

  // JWT errors
  if (err.name === "JsonWebTokenError") {
    sendError(res, "Invalid token", 401, err);
    return;
  }

  if (err.name === "TokenExpiredError") {
    sendError(res, "Token expired", 401, err);
    return;
  }

  // Custom errors with statusCode
  const statusCode = err.statusCode || 500;
  const message = err.message || "Internal server error";

  sendError(res, message, statusCode, err);
}
