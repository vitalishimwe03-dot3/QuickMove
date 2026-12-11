import { Router } from 'express';
import { z } from 'zod';
import { userUpdateSchema } from '@qmr/shared-validation';
import prisma from '../../lib/prisma';
import { asyncHandler, badRequest, forbidden, notFound, validate } from '../../lib/errors';
import { authenticate } from '../../middleware/authenticate';
import { requirePermission } from '../../middleware/authorize';
import { serializeUser } from '../../lib/serialize';
import { audit } from '../../lib/audit';
import { clearPermissionCache } from '../../lib/permissions';

const router = Router();

router.use(authenticate);

/** GET /api/admin/users — registered customers and staff. */
router.get(
  '/',
  requirePermission('customer:manage'),
  validate(
    z.object({
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(20),
      q: z.string().trim().max(120).optional(),
      role: z.enum(['SUPER_ADMIN', 'ADMIN', 'CONTENT_MANAGER', 'CUSTOMER']).optional(),
      status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED']).optional(),
    }),
    'query',
  ),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as {
      page: number;
      pageSize: number;
      q?: string;
      role?: string;
      status?: string;
    };

    const where = {
      ...(query.role ? { role: query.role as never } : {}),
      ...(query.status ? { status: query.status as never } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' as const } },
              { email: { contains: query.q, mode: 'insensitive' as const } },
              { phone: { contains: query.q } },
            ],
          }
        : {}),
    };

    const [total, records] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);

    res.json({
      success: true,
      data: {
        items: records.map(serializeUser),
        meta: {
          page: query.page,
          pageSize: query.pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
        },
      },
    });
  }),
);

/** PATCH /api/admin/users/:id — change role or account status. */
router.patch(
  '/:id',
  requirePermission('user:manage'),
  validate(userUpdateSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.user.findUnique({ where: { id: req.params.id! } });
    if (!existing) throw notFound('User not found');

    const input = req.body as ReturnType<typeof userUpdateSchema.parse>;
    const actor = req.user!;

    // A super administrator may not be demoted by anyone else.
    if (existing.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
      throw forbidden('Only a super administrator can modify this account');
    }
    // Nobody may suspend or demote their own account.
    if (existing.id === actor.id && (input.role || input.status === 'SUSPENDED')) {
      throw badRequest('You cannot change your own role or suspend your own account');
    }
    if (input.role === 'SUPER_ADMIN' && actor.role !== 'SUPER_ADMIN') {
      throw forbidden('Only a super administrator can grant the super administrator role');
    }

    const user = await prisma.user.update({ where: { id: existing.id }, data: input });
    clearPermissionCache();

    await audit(req, 'user.update', 'User', user.id, {
      email: user.email,
      role: user.role,
      status: user.status,
    });

    res.json({ success: true, data: serializeUser(user) });
  }),
);

export default router;
