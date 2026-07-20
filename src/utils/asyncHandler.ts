import { NextFunction, Request, Response } from 'express';

type Handler = (req: Request, res: Response, next: NextFunction) => Promise<unknown>;

// Express doesn't forward rejected promises to error middleware on its own —
// without this, a thrown error in an async controller becomes an unhandled rejection.
export const asyncHandler = (fn: Handler) => (req: Request, res: Response, next: NextFunction): void => {
  fn(req, res, next).catch(next);
};
