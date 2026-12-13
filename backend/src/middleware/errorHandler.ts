import type { ErrorRequestHandler, RequestHandler } from 'express';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
};

/** Last middleware: any thrown or forwarded error becomes JSON. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const status = getErrorStatus(err);
  const message = err instanceof Error ? err.message : 'Internal server error';

  if (env.NODE_ENV === 'production') {
    // Log message only so stack traces stay off the wire and out of access logs.
    logger.error({ status, message }, 'Request failed');
  } else {
    logger.error({ err }, 'Request failed');
  }

  res.status(status).json({ error: message });
};

function getErrorStatus(err: unknown): number {
  if (typeof err === 'object' && err !== null) {
    const maybe = err as { status?: unknown; statusCode?: unknown };
    const code = maybe.status ?? maybe.statusCode;
    if (typeof code === 'number' && code >= 400 && code < 600) {
      return code;
    }
  }
  return 500;
}
