import { Router } from 'express';
import { z } from 'zod';
import prisma from '../../lib/prisma';
import { asyncHandler, validate } from '../../lib/errors';
import { authenticate } from '../../middleware/authenticate';
import { requirePermission } from '../../middleware/authorize';
import { serializeAuditLog } from '../../lib/serialize';

const router = Router();

router.use(authenticate, requirePermission('audit:read'));

/** GET /api/admin/audit-logs */
router.get(
  '/',
  validate(
    z.object({
      page: z.coerce.number().int().min(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(100).default(30),
      entity: z.string().trim().max(40).optional(),
      action: z.string().trim().max(60).optional(),
      q: z.string().trim().max(120).optional(),
    }),
    'query',
  ),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as {
      page: number;
      pageSize: number;
      entity?: string;
      action?: string;
      q?: string;
    };

    const where = {
      ...(query.entity ? { entity: query.entity } : {}),
      ...(query.action ? { action: { contains: query.action } } : {}),
      ...(query.q
        ? {
            OR: [
              { action: { contains: query.q, mode: 'insensitive' as const } },
              { entityId: { contains: query.q } },
              { user: { email: { contains: query.q, mode: 'insensitive' as const } } },
            ],
          }
        : {}),
    };

    const [total, records] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        include: { user: true },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);

    res.json({
      success: true,
      data: {
        items: records.map(serializeAuditLog),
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

export default router;
