import type { Response } from "express";

interface ApiResponseData {
  success: boolean;
  data?: unknown;
  message: string;
  error?: unknown;
}

/**
 * Send a standardized success response.
 */
export function sendSuccess(res: Response, data: unknown, message = "Success", statusCode = 200): void {
  const response: ApiResponseData = {
    success: true,
    data,
    message,
  };
  res.status(statusCode).json(response);
}

/**
 * Send a standardized error response.
 */
export function sendError(res: Response, message = "Something went wrong", statusCode = 500, error?: unknown): void {
  const response: ApiResponseData = {
    success: false,
    message,
    error: process.env.NODE_ENV === "development" ? error : undefined,
  };
  res.status(statusCode).json(response);
}
