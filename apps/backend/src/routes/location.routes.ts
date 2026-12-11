import { Router } from 'express';
import prisma from '../lib/prisma';
import { asyncHandler } from '../lib/errors';
import { serializeLocation } from '../lib/serialize';

const router = Router();

/** GET /api/locations — provinces and districts used by the filters. */
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const locations = await prisma.location.findMany({
      orderBy: [{ type: 'asc' }, { name: 'asc' }],
    });
    res.json({ success: true, data: locations.map(serializeLocation) });
  }),
);

export default router;
