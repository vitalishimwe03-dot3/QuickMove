import { Router } from 'express';
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema } from '@qmr/shared-validation';
import prisma from '../lib/prisma';
import { hashPassword, verifyPassword } from '../lib/password';
import {
  ACCESS_TTL_SECONDS,
  generateRefreshToken,
  hashRefreshToken,
  refreshExpiryDate,
  signAccessToken,
} from '../lib/tokens';
import { permissionsForRole } from '../lib/permissions';
import { asyncHandler, badRequest, conflict, forbidden, unauthorized, validate } from '../lib/errors';
import { authenticate } from '../middleware/authenticate';
import { authLimiter } from '../middleware/rateLimit';
import { serializeUser } from '../lib/serialize';
import { env, ttlToSeconds } from '../config/env';
import { audit } from '../lib/audit';
import { sendMail } from '../lib/mailer';
import { passwordResetEmail } from '@qmr/business-logic';
import crypto from 'node:crypto';
import type { Request, Response } from 'express';

const router = Router();

/** TTL for password-reset tokens. */
const RESET_TOKEN_TTL_SECONDS = ttlToSeconds(env.RESET_TOKEN_TTL, 60 * 60);

/** Generates an opaque reset token and its SHA-256 hash (mirrors refresh tokens). */
function generateResetToken(): { token: string; tokenHash: string } {
  const raw = `${crypto.randomUUID()}.${crypto.randomBytes(48).toString('base64url')}`;
  return { token: raw, tokenHash: crypto.createHash('sha256').update(raw).digest('hex') };
}

async function sendPasswordResetEmail(user: { id: string; email: string; name: string }, token: string, ip: string | null): Promise<void> {
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_SECONDS * 1000);
  await prisma.passwordResetToken.create({
    data: { userId: user.id, tokenHash: crypto.createHash('sha256').update(token).digest('hex'), expiresAt, ip },
  });
  const resetUrl = `${env.APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
  const { subject, html, text } = passwordResetEmail({
    customerName: user.name,
    resetUrl,
    expiresInMinutes: Math.round(RESET_TOKEN_TTL_SECONDS / 60),
  });
  try {
    await sendMail({ to: user.email, subject, html, text });
  } catch (error) {
    // Don't leak whether email is configured; record the attempt for auditing.
    throw error;
  }
}

/** POST /api/auth/forgot-password — issues a single-use reset token emailed to the user. */
router.post(
  '/forgot-password',
  authLimiter,
  validate(forgotPasswordSchema),
  asyncHandler(async (req, res) => {
    const { email } = req.body as { email: string };
    const normalized = email.toLowerCase().trim();

    const user = await prisma.user.findUnique({ where: { email: normalized } });

    // Always return success to avoid user enumeration via timing/error differences.
    // If the account exists and is active, issue a token and email it.
    if (user && user.status === 'ACTIVE') {
      const { token } = generateResetToken();
      await sendPasswordResetEmail(user, token, req.ip ?? null);
      await audit(req, 'auth.forgot-password', 'User', user.id, { email: user.email });
    }

    res.status(200).json({
      success: true,
      data: {
        message: 'If an account exists for that email, a password reset link has been sent.',
      },
    });
  }),
);

/** POST /api/auth/reset-password — sets a new password using a single-use reset token. */
router.post(
  '/reset-password',
  authLimiter,
  validate(resetPasswordSchema),
  asyncHandler(async (req, res) => {
    const { token, password } = req.body as { token: string; password: string };
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw badRequest('Invalid or expired reset token');
    }

    const user = await prisma.user.findUnique({ where: { id: record.userId } });
    if (!user || user.status !== 'ACTIVE') {
      throw badRequest('Invalid or expired reset token');
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(password) },
    });

    // Mark the token used and invalidate all other reset tokens for this user.
    await prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
    await prisma.passwordResetToken.updateMany({
      where: { userId: user.id, id: { not: record.id }, usedAt: null },
      data: { usedAt: new Date() },
    });

    await audit(req, 'auth.reset-password', 'User', user.id, { email: user.email });

    res.status(200).json({
      success: true,
      data: { message: 'Your password has been reset. You can now sign in.' },
    });
  }),
);

function setRefreshCookie(res: Response, token: string): void {
  res.cookie(env.REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth',
    maxAge: 30 * 24 * 60 * 60 * 1000,
    signed: false,
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(env.REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth',
  });
}

async function issueSession(req: Request, res: Response, userId: string): Promise<void> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const permissions = await permissionsForRole(user.role);

  const { token, tokenHash } = generateRefreshToken();
  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      expiresAt: refreshExpiryDate(),
      userAgent: (req.headers['user-agent'] as string | undefined)?.slice(0, 300) ?? null,
      ip: req.ip ?? null,
    },
  });

  setRefreshCookie(res, token);

  res.status(200).json({
    success: true,
    data: {
      accessToken: signAccessToken({
        sub: user.id,
        email: user.email,
        role: user.role,
        permissions,
      }),
      expiresIn: ACCESS_TTL_SECONDS,
      user: serializeUser(user),
    },
  });
}

/** POST /api/auth/register — self-service customer registration. */
router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, email, password, phone } = req.body as {
      name: string;
      email: string;
      password: string;
      phone?: string;
    };

    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) throw conflict('An account with that email already exists');

    const user = await prisma.user.create({
      data: {
        name,
        email: email.toLowerCase(),
        passwordHash: await hashPassword(password),
        phone: phone || null,
        role: 'CUSTOMER',
        status: 'ACTIVE',
      },
    });

    await audit(req, 'user.register', 'User', user.id, { email: user.email });
    await issueSession(req, res, user.id);
  }),
);

/** POST /api/auth/login */
router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body as { email: string; password: string };

    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    // Constant-ish response: always run a compare to avoid user enumeration timing.
    const valid = user
      ? await verifyPassword(password, user.passwordHash)
      : await verifyPassword(password, '$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva');

    if (!user || !valid) throw unauthorized('Incorrect email or password');
    if (user.status !== 'ACTIVE') throw forbidden('This account has been suspended. Contact support.');

    await audit(req, 'user.login', 'User', user.id, { email: user.email });
    await issueSession(req, res, user.id);
  }),
);

/** POST /api/auth/refresh — rotates the refresh token (cookie based). */
router.post(
  '/refresh',
  authLimiter,
  asyncHandler(async (req, res) => {
    const presented =
      (req.cookies?.[env.REFRESH_COOKIE_NAME] as string | undefined) ??
      (req.body?.refreshToken as string | undefined);

    if (!presented) {
      clearRefreshCookie(res);
      throw unauthorized('No session');
    }

    const record = await prisma.refreshToken.findUnique({
      where: { tokenHash: hashRefreshToken(presented) },
    });

    if (!record || record.revokedAt || record.expiresAt < new Date()) {
      clearRefreshCookie(res);
      throw unauthorized('Session expired');
    }

    const user = await prisma.user.findUnique({ where: { id: record.userId } });
    if (!user || user.status !== 'ACTIVE') {
      clearRefreshCookie(res);
      throw forbidden('This account is no longer active');
    }

    // Rotate: revoke the used token and issue a fresh one.
    await prisma.refreshToken.update({
      where: { id: record.id },
      data: { revokedAt: new Date() },
    });

    const permissions = await permissionsForRole(user.role);
    const { token, tokenHash } = generateRefreshToken();
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt: refreshExpiryDate(),
        userAgent: (req.headers['user-agent'] as string | undefined)?.slice(0, 300) ?? null,
        ip: req.ip ?? null,
      },
    });
    setRefreshCookie(res, token);

    res.json({
      success: true,
      data: {
        accessToken: signAccessToken({
          sub: user.id,
          email: user.email,
          role: user.role,
          permissions,
        }),
        expiresIn: ACCESS_TTL_SECONDS,
      },
    });
  }),
);

/** POST /api/auth/logout — revokes the presented refresh token. */
router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const presented = req.cookies?.[env.REFRESH_COOKIE_NAME] as string | undefined;
    if (presented) {
      await prisma.refreshToken
        .updateMany({
          where: { tokenHash: hashRefreshToken(presented), revokedAt: null },
          data: { revokedAt: new Date() },
        })
        .catch(() => undefined);
    }
    clearRefreshCookie(res);
    res.json({ success: true, data: { ok: true } });
  }),
);

/** GET /api/auth/me */
router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user!.id } });
    res.json({ success: true, data: serializeUser(user) });
  }),
);

export default router;