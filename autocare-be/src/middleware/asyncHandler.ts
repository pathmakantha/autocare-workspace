import { NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Wraps an async route handler so a rejected promise reaches the Express error
 * handler.
 *
 * Express 4 does not await handlers, so `async (req, res) => { throw }` produces an
 * *unhandled rejection*: the error handler never runs, no response is ever sent, and
 * the client hangs until it times out. Every handler in this API is async and touches
 * the database, so without this an ordinary query failure is both a hung request and
 * an unhandled rejection at the process level.
 */
export function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => {
    handler(req, res, next).catch(next);
  };
}

export default asyncHandler;
