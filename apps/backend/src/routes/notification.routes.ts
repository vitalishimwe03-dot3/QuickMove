import { Router } from 'express';
import prisma from '../lib/prisma';
import { asyncHandler, notFound } from '../lib/errors';
import { authenticate } from '../middleware/authenticate';
import { serializeNotification } from '../lib/serialize';

const router = Router();

router.use(authenticate);

/** GET /api/notifications — personal notifications (staff also see broadcasts). */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const isStaff = req.user!.role !== 'CUSTOMER';

    const records = await prisma.appNotification.findMany({
      where: isStaff ? { OR: [{ userId: req.user!.id }, { userId: null }] } : { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.json({ success: true, data: records.map(serializeNotification) });
  }),
);

/** PATCH /api/notifications/:id/read */
router.patch(
  '/:id/read',
  asyncHandler(async (req, res) => {
    const existing = await prisma.appNotification.findUnique({ where: { id: req.params.id! } });
    if (!existing) throw notFound('Notification not found');
    if (existing.userId && existing.userId !== req.user!.id) throw notFound('Notification not found');

    const record = await prisma.appNotification.update({
      where: { id: existing.id },
      data: { read: true },
    });
    res.json({ success: true, data: serializeNotification(record) });
  }),
);

/** PATCH /api/notifications/read-all */
router.patch(
  '/read-all',
  asyncHandler(async (req, res) => {
    const isStaff = req.user!.role !== 'CUSTOMER';
    await prisma.appNotification.updateMany({
      where: isStaff
        ? { read: false, OR: [{ userId: req.user!.id }, { userId: null }] }
        : { read: false, userId: req.user!.id },
      data: { read: true },
    });
    res.json({ success: true, data: { ok: true } });
  }),
);

export default router;
