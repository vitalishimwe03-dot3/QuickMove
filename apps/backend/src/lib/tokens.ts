import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import type { JwtPayload, Permission, UserRole } from '@qmr/shared-types';
import { env, ttlToSeconds } from '../config/env';

export const ACCESS_TTL_SECONDS = ttlToSeconds(env.JWT_ACCESS_TTL, 900);
export const REFRESH_TTL_SECONDS = ttlToSeconds(env.JWT_REFRESH_TTL, 60 * 60 * 24 * 30);

export interface AccessTokenClaims {
  sub: string;
  email: string;
  role: UserRole;
  permissions: Permission[];
}

export function signAccessToken(claims: AccessTokenClaims): string {
  return jwt.sign({ ...claims, type: 'access' }, env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_TTL_SECONDS,
    issuer: 'quick-move-rwanda',
  });
}

export function verifyAccessToken(token: string): AccessTokenClaims & { type: string } {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    issuer: 'quick-move-rwanda',
  }) as JwtPayload;
  if (payload.type !== 'access') throw new Error('Invalid token type');
  return payload as AccessTokenClaims & { type: string };
}

/**
 * Refresh tokens are opaque strings of the form `<uuid>.<random>`.
 * Only the SHA-256 hash is persisted, so a database leak cannot mint sessions.
 */
export function generateRefreshToken(): { token: string; tokenHash: string; jti: string } {
  const jti = crypto.randomUUID();
  const token = `${jti}.${crypto.randomBytes(48).toString('base64url')}`;
  const tokenHash = hashRefreshToken(token);
  return { token, tokenHash, jti };
}

export function hashRefreshToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function refreshExpiryDate(): Date {
  return new Date(Date.now() + REFRESH_TTL_SECONDS * 1000);
}
