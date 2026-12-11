import { Router } from 'express';
import { settingsUpdateSchema } from '@qmr/shared-validation';
import prisma from '../lib/prisma';
import { asyncHandler, validate } from '../lib/errors';
import { authenticate } from '../middleware/authenticate';
import { requirePermission } from '../middleware/authorize';
import { serializeSetting } from '../lib/serialize';
import { audit } from '../lib/audit';

const publicRouter = Router();
const adminRouter = Router();

/** GET /api/settings — public key/value map consumed by every frontend. */
publicRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const settings = await prisma.setting.findMany({ orderBy: [{ group: 'asc' }, { key: 'asc' }] });
    const map: Record<string, unknown> = {};
    for (const setting of settings) map[setting.key] = setting.value;

    res.json({
      success: true,
      data: {
        values: map,
        groups: settings.map(serializeSetting),
      },
    });
  }),
);

/** GET /api/admin/settings */
adminRouter.get(
  '/',
  authenticate,
  requirePermission('settings:manage'),
  asyncHandler(async (_req, res) => {
    const settings = await prisma.setting.findMany({ orderBy: [{ group: 'asc' }, { key: 'asc' }] });
    res.json({ success: true, data: settings.map(serializeSetting) });
  }),
);

/** PUT /api/admin/settings — bulk upsert. */
adminRouter.put(
  '/',
  authenticate,
  requirePermission('settings:manage'),
  validate(settingsUpdateSchema),
  asyncHandler(async (req, res) => {
    const { settings } = req.body as ReturnType<typeof settingsUpdateSchema.parse>;

    const updated = await prisma.$transaction(
      settings.map((setting) =>
        prisma.setting.upsert({
          where: { key: setting.key },
          update: { value: setting.value as never, group: setting.group ?? 'general' },
          create: {
            key: setting.key,
            value: setting.value as never,
            group: setting.group ?? 'general',
          },
        }),
      ),
    );

    await audit(req, 'settings.update', 'Setting', null, {
      keys: settings.map((setting) => setting.key),
    });

    res.json({ success: true, data: updated.map(serializeSetting) });
  }),
);

export { publicRouter, adminRouter };
