import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/** Attach a correlation id to every request (echoed in the X-Request-Id header). */
export function requestId(req: Request, res: Response, next: NextFunction): void {
  const incoming = req.headers['x-request-id'];
  const id = typeof incoming === 'string' && incoming.length <= 64 ? incoming : crypto.randomUUID();
  req.requestId = id;
  res.setHeader('X-Request-Id', id);
  next();
}
