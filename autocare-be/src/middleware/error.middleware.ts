import crypto from 'crypto';
import { NextFunction, Request, Response } from 'express';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

interface BodyParserError extends Error {
  status?: number;
  statusCode?: number;
  type?: string;
}

/**
 * Turns anything thrown in a handler into a response that says nothing the caller
 * shouldn't know.
 *
 * Stack traces, Prisma error text, and driver messages routinely contain table and
 * column names, query fragments, and occasionally connection details, so unexpected
 * failures always answer with a fixed string. The detail goes to the server log,
 * keyed by a short reference the user can quote in a bug report.
 */
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (res.headersSent) return;

  if (err instanceof ApiError) {
    return res.status(err.status).json({ message: err.message });
  }

  // express.json() failures: oversized body, or syntactically invalid JSON. Both are
  // the caller's fault, and reporting them as 500s hides real server problems.
  const bodyErr = err as BodyParserError;
  const status = bodyErr?.status ?? bodyErr?.statusCode;
  if (bodyErr?.type === 'entity.too.large' || status === 413) {
    return res.status(413).json({ message: 'Request body is too large' });
  }
  if (bodyErr?.type === 'entity.parse.failed' || (status === 400 && bodyErr instanceof SyntaxError)) {
    return res.status(400).json({ message: 'Request body is not valid JSON' });
  }

  const reference = crypto.randomBytes(6).toString('hex');
  console.error(`[error ${reference}] ${req.method} ${req.path}`, err);
  return res.status(500).json({ message: 'Internal server error', reference });
}

export function notFoundHandler(req: Request, res: Response) {
  // The original response echoed req.path straight back, which reflects attacker-
  // controlled text into the response body. Route shape isn't a secret, but there is
  // no reason to reflect arbitrary input either.
  res.status(404).json({ message: 'Not found' });
}
