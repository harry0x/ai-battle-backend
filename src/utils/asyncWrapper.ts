import type { Request, Response, NextFunction } from "express";

/**
 * Wraps an async route handler to automatically catch errors
 * and forward them to the Express error handler.
 */
export function asyncWrapper(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    fn(req, res, next).catch(next);
  };
}
