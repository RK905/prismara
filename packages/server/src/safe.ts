import type { NextFunction, Request, RequestHandler, Response } from "express";

/**
 * Wrap an async route so a rejected promise becomes a 500 for that one request.
 * Express 4 does not catch these itself, and an unhandled rejection takes the whole process down:
 * every player in every room, for one bad request.
 */
export function safe(handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    handler(req, res, next).catch(next);
  };
}
