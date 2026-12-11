import type { NextFunction, Request, Response } from 'express';
import prisma from '../lib/prisma';
import { verifyAccessToken } from '../lib/tokens';
import { permissionsForRole } from '../lib/permissions';
import { unauthorized } from '../lib/errors';

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

async function attachUser(req: Request): Promise<boolean> {
  const token = extractBearer(req);
  if (!token) return false;

  try {
    const claims = verifyAccessToken(token);
    const user = await prisma.user.findUnique({ where: { id: claims.sub } });
    if (!user || user.status !== 'ACTIVE') return false;

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      status: user.status,
    };
    req.permissions = await permissionsForRole(user.role);
    return true;
  } catch {
    return false;
  }
}

/** Populates req.user when a valid token is present; never rejects. */
export async function optionalAuthenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    await attachUser(req);
    next();
  } catch (error) {
    next(error);
  }
}

/** Requires a valid access token and an ACTIVE account. */
export async function authenticate(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const ok = await attachUser(req);
    if (!ok) {
      next(unauthorized('Sign in to continue'));
      return;
    }
    next();
  } catch (error) {
    next(error);
  }
}
