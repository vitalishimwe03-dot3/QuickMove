import { Router } from 'express';
import prisma from '../../lib/prisma';
import { asyncHandler, badRequest, notFound, validate } from '../../lib/errors';
import { authenticate } from '../../middleware/authenticate';
import { requirePermission } from '../../middleware/authorize';
import { paginationSchema, productQuerySchema } from '@qmr/shared-validation';
import type { ProductQueryInput } from '@qmr/shared-validation';
import { serializeProduct } from '../../lib/serialize';
import { audit } from '../../lib/audit';

const router = Router();

router.use(authenticate, requirePermission('product:read'));

/** GET /api/admin/products — every status, including drafts and expired. */
router.get(
  '/',
  validate(productQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as ProductQueryInput;

    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.category ? { category: { slug: query.category } } : {}),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' as const } },
              { slug: { contains: query.q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [total, records] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        include: {
          images: true,
          attributes: true,
          category: true,
          _count: { select: { favorites: true, inquiries: true } },
        },
        orderBy: { updatedAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);

    res.json({
      success: true,
      data: {
        items: records.map(serializeProduct),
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

/** GET /api/admin/products/:id */
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const record = await prisma.product.findUnique({
      where: { id: req.params.id! },
      include: { images: true, attributes: true, category: true },
    });
    if (!record) throw notFound('Product not found');
    res.json({ success: true, data: serializeProduct(record) });
  }),
);

/** POST /api/admin/products/:id/duplicate */
router.post(
  '/:id/duplicate',
  requirePermission('product:create'),
  asyncHandler(async (req, res) => {
    const source = await prisma.product.findUnique({
      where: { id: req.params.id! },
      include: { images: true, attributes: true },
    });
    if (!source) throw notFound('Product not found');

    const copy = await prisma.product.create({
      data: {
        title: `${source.title} (copy)`,
        slug: `${source.slug}-copy-${Date.now().toString(36)}`,
        description: source.description,
        price: source.price,
        currency: source.currency,
        categoryId: source.categoryId,
        status: 'DRAFT',
        province: source.province,
        district: source.district,
        sector: source.sector,
        address: source.address,
        contactName: source.contactName,
        contactPhone: source.contactPhone,
        contactEmail: source.contactEmail,
        images: {
          create: source.images.map((image) => ({
            url: image.url,
            publicId: image.publicId,
            alt: image.alt,
            sortOrder: image.sortOrder,
          })),
        },
        attributes: {
          create: source.attributes.map((attribute) => ({
            key: attribute.key,
            value: attribute.value,
            label: attribute.label,
          })),
        },
      },
      include: { images: true, attributes: true, category: true },
    });

    await audit(req, 'product.duplicate', 'Product', copy.id, { from: source.id });
    res.status(201).json({ success: true, data: serializeProduct(copy) });
  }),
);

export default router;
