import type { Request, Response, NextFunction } from "express";
import { type ZodSchema, ZodError } from "zod";
import { sendError } from "../utils/apiResponse.js";

/**
 * Middleware factory that validates request body against a Zod schema.
 * Returns 400 with structured validation errors on failure.
 */
export function validateBody(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      req.body = schema.parse(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((e) => `${e.path.join(".")}: ${e.message}`);
        sendError(res, messages.join(", "), 400, error.issues);
        return;
      }
      next(error);
    }
  };
}

/**
 * Middleware factory that validates request query params against a Zod schema.
 */
export function validateQuery(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.query);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (req as any).query = parsed;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((e) => `${e.path.join(".")}: ${e.message}`);
        sendError(res, messages.join(", "), 400, error.issues);
        return;
      }
      next(error);
    }
  };
}

/**
 * Middleware factory that validates request params against a Zod schema.
 */
export function validateParams(schema: ZodSchema) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req.params);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (req as any).params = parsed;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const messages = error.issues.map((e) => `${e.path.join(".")}: ${e.message}`);
        sendError(res, messages.join(", "), 400, error.issues);
        return;
      }
      next(error);
    }
  };
}
