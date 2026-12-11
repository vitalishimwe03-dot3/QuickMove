import { Router } from 'express';
import { advertisementCreateSchema, advertisementUpdateSchema } from '@qmr/shared-validation';
import { canTransitionAd, isAdRunning } from '@qmr/business-logic';
import prisma from '../lib/prisma';
import { asyncHandler, badRequest, notFound, validate } from '../lib/errors';
import { authenticate } from '../middleware/authenticate';
import { requirePermission } from '../middleware/authorize';
import { serializeAdvertisement } from '../lib/serialize';
import { audit } from '../lib/audit';

const publicRouter = Router();
const adminRouter = Router();

/** GET /api/advertisements — currently running campaigns (homepage slots). */
publicRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const now = new Date();

    // Lazily expire finished campaigns so the public view is always accurate.
    await prisma.advertisement
      .updateMany({ where: { status: 'ACTIVE', endsAt: { lt: now } }, data: { status: 'EXPIRED' } })
      .catch(() => undefined);

    const records = await prisma.advertisement.findMany({
      where: { status: 'ACTIVE', startsAt: { lte: now }, endsAt: { gte: now } },
      include: {
        product: { include: { images: true, category: true, _count: { select: { favorites: true } } } },
      },
      orderBy: [{ type: 'desc' }, { endsAt: 'asc' }],
      take: 24,
    });

    res.json({
      success: true,
      data: records
        .filter((record) => record.product?.status === 'ACTIVE')
        .map(serializeAdvertisement),
    });
  }),
);

adminRouter.use(authenticate, requirePermission('advertisement:manage'));

/** GET /api/admin/advertisements */
adminRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 20));
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;

    const where = {
      ...(status ? { status: status as never } : {}),
      ...(q
        ? {
            OR: [
              { product: { title: { contains: q, mode: 'insensitive' as const } } },
              { notes: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [total, records] = await Promise.all([
      prisma.advertisement.count({ where }),
      prisma.advertisement.findMany({
        where,
        include: {
          product: { include: { images: true, category: true, _count: { select: { favorites: true } } } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({
      success: true,
      data: {
        items: records.map(serializeAdvertisement),
        meta: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
      },
    });
  }),
);

/** POST /api/admin/advertisements — schedule a campaign for a listing. */
adminRouter.post(
  '/',
  validate(advertisementCreateSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as ReturnType<typeof advertisementCreateSchema.parse>;

    const product = await prisma.product.findUnique({ where: { id: input.productId } });
    if (!product) throw notFound('Product not found');
    if (input.endsAt <= input.startsAt) throw badRequest('The end date must be after the start date');

    const record = await prisma.advertisement.create({
      data: {
        productId: input.productId,
        type: input.type,
        status: input.status,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        amount: input.amount ?? null,
        notes: input.notes ?? null,
      },
      include: { product: { include: { images: true, category: true } } },
    });

    await audit(req, 'advertisement.create', 'Advertisement', record.id, {
      product: product.title,
      type: record.type,
    });
    res.status(201).json({ success: true, data: serializeAdvertisement(record) });
  }),
);

/** PATCH /api/admin/advertisements/:id — approve, reject, pause, reschedule. */
adminRouter.patch(
  '/:id',
  validate(advertisementUpdateSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.advertisement.findUnique({ where: { id: req.params.id! } });
    if (!existing) throw notFound('Advertisement not found');

    const input = req.body as ReturnType<typeof advertisementUpdateSchema.parse>;

    if (input.status && !canTransitionAd(existing.status, input.status)) {
      throw badRequest(`Cannot move this advertisement from ${existing.status} to ${input.status}`);
    }

    const startsAt = input.startsAt ?? existing.startsAt;
    const endsAt = input.endsAt ?? existing.endsAt;
    if (endsAt <= startsAt) throw badRequest('The end date must be after the start date');

    const record = await prisma.advertisement.update({
      where: { id: existing.id },
      data: { ...input, startsAt, endsAt },
      include: { product: { include: { images: true, category: true } } },
    });

    await audit(req, 'advertisement.update', 'Advertisement', record.id, {
      status: record.status,
      from: existing.status,
    });
    res.json({ success: true, data: serializeAdvertisement(record) });
  }),
);

/** DELETE /api/admin/advertisements/:id */
adminRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.advertisement.findUnique({ where: { id: req.params.id! } });
    if (!existing) throw notFound('Advertisement not found');

    await prisma.advertisement.delete({ where: { id: existing.id } });
    await audit(req, 'advertisement.delete', 'Advertisement', existing.id, null);
    res.json({ success: true, data: { id: existing.id } });
  }),
);

export { publicRouter, adminRouter };
