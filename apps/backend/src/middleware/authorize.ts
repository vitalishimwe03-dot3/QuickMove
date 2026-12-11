import type { NextFunction, Request, Response } from 'express';
import type { Permission } from '@qmr/shared-types';
import { forbidden, unauthorized } from '../lib/errors';

/** Server-side authorization — permissions are loaded from the database. */
export function requirePermission(...permissions: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(unauthorized());
      return;
    }
    const granted = req.permissions ?? [];
    const missing = permissions.filter((permission) => !granted.includes(permission));
    if (missing.length > 0) {
      next(forbidden(`Missing permission: ${missing.join(', ')}`));
      return;
    }
    next();
  };
}

/** Staff-only access (any administrative role). */
export function requireStaff(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user) {
    next(unauthorized());
    return;
  }
  if (req.user.role === 'CUSTOMER') {
    next(forbidden('This area is restricted to staff accounts'));
    return;
  }
  next();
}
