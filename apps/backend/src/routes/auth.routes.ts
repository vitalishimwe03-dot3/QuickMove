import { Router } from 'express';
import { loginSchema, registerSchema } from '@qmr/shared-validation';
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
import { asyncHandler, conflict, forbidden, unauthorized, validate } from '../lib/errors';
import { authenticate } from '../middleware/authenticate';
import { authLimiter } from '../middleware/rateLimit';
import { serializeUser } from '../lib/serialize';
import { env } from '../config/env';
import { audit } from '../lib/audit';
import type { Request, Response } from 'express';

const router = Router();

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
