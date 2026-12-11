import { Router } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { asyncHandler, notFound, validate } from '../lib/errors';
import { authenticate } from '../middleware/authenticate';
import { serializeProduct } from '../lib/serialize';

const router = Router();

router.use(authenticate);

/** GET /api/favorites — the signed-in customer's saved listings. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const records = await prisma.favorite.findMany({
      where: { userId: req.user!.id },
      include: {
        product: {
          include: { images: true, category: true, _count: { select: { favorites: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: records
        .filter((record) => record.product)
        .map((record) => ({
          ...serializeProduct(record.product!),
          isInFavorite: true,
          favoritedAt: record.createdAt.toISOString(),
        })),
    });
  }),
);

/** POST /api/favorites — save a listing (idempotent). */
router.post(
  '/',
  validate(z.object({ productId: z.string().min(1) })),
  asyncHandler(async (req, res) => {
    const { productId } = req.body as { productId: string };

    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw notFound('Product not found');

    await prisma.favorite.upsert({
      where: { userId_productId: { userId: req.user!.id, productId } },
      update: {},
      create: { userId: req.user!.id, productId },
    });

    res.status(201).json({ success: true, data: { productId } });
  }),
);

/** DELETE /api/favorites/:productId */
router.delete(
  '/:productId',
  asyncHandler(async (req, res) => {
    await prisma.favorite.deleteMany({
      where: { userId: req.user!.id, productId: req.params.productId },
    });
    res.json({ success: true, data: { productId: req.params.productId } });
  }),
);

export default router;
