import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodSchema } from 'zod';
import { formatZodErrors } from '@qmr/shared-validation';
import logger from './logger';

export class HttpError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly errors?: Record<string, string[]>;

  constructor(status: number, message: string, code?: string, errors?: Record<string, string[]>) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export const badRequest = (message: string, errors?: Record<string, string[]>) =>
  new HttpError(400, message, 'BAD_REQUEST', errors);
export const unauthorized = (message = 'Authentication required') =>
  new HttpError(401, message, 'UNAUTHORIZED');
export const forbidden = (message = 'You do not have permission to perform this action') =>
  new HttpError(403, message, 'FORBIDDEN');
export const notFound = (message = 'Resource not found') => new HttpError(404, message, 'NOT_FOUND');
export const conflict = (message: string) => new HttpError(409, message, 'CONFLICT');
export const tooMany = (message = 'Too many requests, please try again later.') =>
  new HttpError(429, message, 'RATE_LIMITED');

/** Wrap an async route handler so rejections reach the error middleware. */
export function asyncHandler<
  T extends (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
>(handler: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

/** Validate `req[source]` against a Zod schema, replacing it with the parsed value. */
export function validate<T>(schema: ZodSchema<T>, source: 'body' | 'query' | 'params' = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      next(badRequest('Please correct the highlighted fields', formatZodErrors(result.error)));
      return;
    }
    // Express 5 makes req.query a getter; assign through a cast when needed.
    if (source === 'query') {
      Object.assign(req, { query: result.data });
    } else if (source === 'params') {
      Object.assign(req, { params: result.data });
    } else {
      req.body = result.data;
    }
    next();
  };
}

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    code: 'NOT_FOUND',
  });
}

/** Central error handler — never leaks internals to clients. */
export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (res.headersSent) return;

  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: 'Please correct the highlighted fields',
      code: 'VALIDATION_ERROR',
      errors: formatZodErrors(error),
    });
    return;
  }

  if (error instanceof HttpError) {
    if (error.status >= 500) {
      logger.error(error.message, { status: error.status, path: req.path, stack: error.stack });
    }
    res.status(error.status).json({
      success: false,
      message: error.message,
      code: error.code,
      errors: error.errors,
    });
    return;
  }

  const anyError = error as { code?: string; message?: string };
  // Prisma unique constraint
  if (anyError?.code === 'P2002') {
    res.status(409).json({
      success: false,
      message: 'A record with that value already exists.',
      code: 'CONFLICT',
    });
    return;
  }
  if (anyError?.code === 'P2025') {
    res.status(404).json({ success: false, message: 'Record not found.', code: 'NOT_FOUND' });
    return;
  }

  logger.error('Unhandled error', {
    message: anyError?.message,
    stack: error instanceof Error ? error.stack : undefined,
    path: req.path,
  });

  res.status(500).json({
    success: false,
    message: 'Something went wrong on our side. Please try again.',
    code: 'INTERNAL_ERROR',
  });
}
