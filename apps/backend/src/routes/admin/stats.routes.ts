import { Router } from 'express';
import { z } from 'zod';
import prisma from '../../lib/prisma';
import { asyncHandler, validate } from '../../lib/errors';
import { authenticate } from '../../middleware/authenticate';
import { requirePermission } from '../../middleware/authorize';
import { audit as writeAudit } from '../../lib/audit';

const router = Router();

router.use(authenticate, requirePermission('dashboard:read'));

/** GET /api/admin/stats — headline dashboard metrics. */
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);

    const [
      totalProducts,
      totalCategories,
      totalCustomers,
      totalInquiries,
      newInquiries,
      activeAds,
      pendingAds,
      expiredAds,
      featuredAds,
      pendingProducts,
      expiredProducts,
      publishedProducts,
    ] = await Promise.all([
      prisma.product.count(),
      prisma.category.count(),
      prisma.user.count({ where: { role: 'CUSTOMER' } }),
      prisma.inquiry.count(),
      prisma.inquiry.count({ where: { status: 'NEW' } }),
      prisma.advertisement.count({ where: { status: 'ACTIVE' } }),
      prisma.advertisement.count({ where: { status: 'PENDING' } }),
      prisma.advertisement.count({ where: { status: 'EXPIRED' } }),
      prisma.advertisement.count({ where: { type: 'FEATURED', status: 'ACTIVE' } }),
      prisma.product.count({ where: { status: 'PENDING' } }),
      prisma.product.count({ where: { status: 'EXPIRED' } }),
      prisma.product.count({ where: { status: 'ACTIVE', createdAt: { gte: thirtyDaysAgo } } }),
    ]);

    res.json({
      success: true,
      data: {
        totalProducts,
        totalCategories,
        totalCustomers,
        totalInquiries,
        activeAds,
        pendingAds,
        expiredAds,
        featuredAds,
        pendingProducts,
        expiredProducts,
        publishedProducts,
        newInquiries,
      },
    });
  }),
);

/** GET /api/admin/activity — latest audit trail entries. */
router.get(
  '/activity',
  validate(
    z.object({ limit: z.coerce.number().int().min(1).max(50).default(10) }),
    'query',
  ),
  asyncHandler(async (req, res) => {
    const { limit } = req.query as unknown as { limit: number };

    const records = await prisma.auditLog.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { user: true },
    });

    res.json({
      success: true,
      data: records.map((record) => ({
        id: record.id,
        action: record.action,
        entity: record.entity,
        description: describe(record.action, record.entity, record.metadata),
        createdAt: record.createdAt.toISOString(),
        userName: record.user?.name ?? null,
      })),
    });
  }),
);

function describe(
  action: string,
  entity: string,
  metadata: unknown,
): string {
  const meta = (metadata ?? {}) as Record<string, unknown>;
  const detail =
    typeof meta.title === 'string'
      ? meta.title
      : typeof meta.name === 'string'
        ? meta.name
        : typeof meta.to === 'string'
          ? `→ ${meta.to}`
          : '';
  const verb = action.split('.').pop()?.replace(/_/g, ' ') ?? action;
  return `${verb} ${entity.toLowerCase()}${detail ? `: ${detail}` : ''}`.trim();
}

/** GET /api/admin/stats/inquiries — inquiries per day for a chart. */
router.get(
  '/inquiries',
  validate(z.object({ days: z.coerce.number().int().min(7).max(90).default(14) }), 'query'),
  asyncHandler(async (req, res) => {
    const { days } = req.query as unknown as { days: number };
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    from.setDate(from.getDate() - (days - 1));

    const rows = await prisma.inquiry.findMany({
      where: { createdAt: { gte: from } },
      select: { createdAt: true },
    });

    const buckets = new Map<string, number>();
    for (let i = 0; i < days; i++) {
      const day = new Date(from);
      day.setDate(from.getDate() + i);
      buckets.set(day.toISOString().slice(0, 10), 0);
    }
    for (const row of rows) {
      const key = row.createdAt.toISOString().slice(0, 10);
      buckets.set(key, (buckets.get(key) ?? 0) + 1);
    }

    res.json({
      success: true,
      data: Array.from(buckets.entries()).map(([label, value]) => ({ label, value })),
    });
  }),
);

/** GET /api/admin/stats/products-by-category */
router.get(
  '/products-by-category',
  asyncHandler(async (_req, res) => {
    const rows = await prisma.category.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { _count: { select: { products: true } } },
    });

    res.json({
      success: true,
      data: rows.map((row) => ({ label: row.name, value: row._count.products })),
    });
  }),
);

export default router;
