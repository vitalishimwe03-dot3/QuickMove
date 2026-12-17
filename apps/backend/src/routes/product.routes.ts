import { Router } from 'express';
import type { Prisma } from '@prisma/client';
import {
  productCreateSchema,
  productQuerySchema,
  productUpdateSchema,
} from '@qmr/shared-validation';
import { can, canTransitionProduct } from '@qmr/business-logic';
import { uniqueSlug } from '@qmr/shared-utils';
import type { ProductQueryInput } from '@qmr/shared-validation';
import prisma from '../lib/prisma';
import { asyncHandler, badRequest, forbidden, notFound, validate } from '../lib/errors';
import { authenticate, optionalAuthenticate } from '../middleware/authenticate';
import { requirePermission } from '../middleware/authorize';
import { upload } from '../lib/storage';
import { storeImage, removeImage } from '../lib/storage';
import { serializeProduct, serializeProductImage } from '../lib/serialize';
import { audit } from '../lib/audit';
import { logger } from '../lib/logger';

const router = Router();

// ── Helpers ───────────────────────────────────────────────────────────────

function buildWhere(query: ProductQueryInput, publicOnly: boolean): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {};

  if (publicOnly) {
    where.status = 'ACTIVE';
  } else if (query.status) {
    where.status = query.status;
  }

  if (query.q) {
    where.OR = [
      { title: { contains: query.q, mode: 'insensitive' } },
      { description: { contains: query.q, mode: 'insensitive' } },
      { address: { contains: query.q, mode: 'insensitive' } },
      { sector: { contains: query.q, mode: 'insensitive' } },
    ];
  }

  if (query.category) {
    where.category = { slug: query.category };
  }

  if (query.minPrice != null || query.maxPrice != null) {
    where.price = {
      ...(query.minPrice != null ? { gte: query.minPrice } : {}),
      ...(query.maxPrice != null ? { lte: query.maxPrice } : {}),
    };
  }

  if (query.province) where.province = { equals: query.province, mode: 'insensitive' };
  if (query.district) where.district = { equals: query.district, mode: 'insensitive' };
  if (query.featured) where.featured = true;

  if (publicOnly) {
    where.AND = [{ OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }] }];
  }

  return where;
}

function buildOrderBy(sort: ProductQueryInput['sort']): Prisma.ProductOrderByWithRelationInput {
  switch (sort) {
    case 'price_asc':
      return { price: 'asc' };
    case 'price_desc':
      return { price: 'desc' };
    case 'popular':
      return { views: 'desc' };
    case 'oldest':
      return { createdAt: 'asc' };
    case 'newest':
    default:
      return { publishedAt: 'desc' };
  }
}

async function resolveSlugOrId(value: string) {
  return (
    (await prisma.product.findUnique({ where: { slug: value } })) ??
    (await prisma.product.findUnique({ where: { id: value } }))
  );
}

const includeFull = {
  images: true,
  attributes: true,
  category: true,
  _count: { select: { favorites: true } },
} satisfies Prisma.ProductInclude;

// ── Public catalogue ──────────────────────────────────────────────────────

/** GET /api/products — paginated, filtered, server-side sorted catalogue. */
router.get(
  '/',
  optionalAuthenticate,
  validate(productQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as ProductQueryInput;
    const publicOnly = !req.permissions?.includes('product:read');
    const where = buildWhere(query, publicOnly);

    const [total, records] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        include: includeFull,
        orderBy: buildOrderBy(query.sort),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);

    let favoriteIds = new Set<string>();
    if (req.user) {
      const favorites = await prisma.favorite.findMany({
        where: { userId: req.user.id, productId: { in: records.map((r) => r.id) } },
        select: { productId: true },
      });
      favoriteIds = new Set(favorites.map((f) => f.productId));
    }

    res.json({
      success: true,
      data: {
        items: records.map((record) => ({
          ...serializeProduct(record),
          isInFavorite: favoriteIds.has(record.id),
        })),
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

/** GET /api/products/:slug — full detail; also accepts an id. */
router.get(
  '/:slug',
  optionalAuthenticate,
  asyncHandler(async (req, res) => {
    const record = await resolveSlugOrId(req.params.slug!);
    if (!record) throw notFound('Product not found');

    const publicOnly = !req.permissions?.includes('product:read');
    if (publicOnly && record.status !== 'ACTIVE') throw notFound('Product not found');

    const [full, favorite] = await Promise.all([
      prisma.product.findUnique({
        where: { id: record.id },
        include: includeFull,
      }),
      req.user
        ? prisma.favorite.findUnique({
            where: { userId_productId: { userId: req.user.id, productId: record.id } },
          })
        : Promise.resolve(null),
    ]);

    res.json({
      success: true,
      data: {
        ...serializeProduct(full!),
        isInFavorite: Boolean(favorite),
      },
    });
  }),
);

/** POST /api/products/:id/visit — lightweight view counter. */
router.post(
  '/:id/visit',
  asyncHandler(async (req, res) => {
    const record = await prisma.product.findUnique({ where: { id: req.params.id! } });
    if (!record) throw notFound('Product not found');

    await prisma.product
      .update({ where: { id: record.id }, data: { views: { increment: 1 } } })
      .catch((error) => logger.warn('view increment failed', { error: String(error) }));

    res.status(204).end();
  }),
);

/**
 * GET /api/products/:slug/related — similar ACTIVE listings for the detail page.
 * Ranking: same category (+ district bonus), nearest price bands first, then views.
 * Logged-in callers get `isInFavorite` flags; staff never see drafts here.
 */
router.get(
  '/:slug/related',
  optionalAuthenticate,
  asyncHandler(async (req, res) => {
    const limit = Math.min(12, Math.max(1, Number(req.query.limit) || 4));
    const source = await resolveSlugOrId(req.params.slug!);
    if (!source) throw notFound('Product not found');

    const price = Number(source.price);
    const low = price > 0 ? Math.max(0, price * 0.5) : undefined;
    const high = price > 0 ? price * 2 : undefined;

    const candidates = await prisma.product.findMany({
      where: {
        id: { not: source.id },
        status: 'ACTIVE',
        OR: [{ expiresAt: null }, { expiresAt: { gte: new Date() } }],
        AND: [
          {
            OR: [
              { categoryId: source.categoryId },
              ...(source.district ? [{ district: { equals: source.district, mode: 'insensitive' as const } }] : []),
              ...(low !== undefined && high !== undefined ? [{ price: { gte: low, lte: high } }] : []),
            ],
          },
        ],
      },
      include: includeFull,
      take: 60,
    });

    const score = (p: (typeof candidates)[number]): number => {
      let s = 0;
      if (p.categoryId === source.categoryId) s += 40;
      if (source.district && p.district?.toLowerCase() === source.district.toLowerCase()) s += 15;
      if (source.province && p.province?.toLowerCase() === source.province.toLowerCase()) s += 5;
      if (price > 0) {
        const ratio = Math.abs(Number(p.price) - price) / price;
        s += Math.max(0, 30 * (1 - ratio));
      }
      s += Math.min(10, Number(p.views ?? 0) / 100);
      if (p.featured) s += 5;
      return s;
    };

    const ranked = candidates
      .map((record) => ({ record, points: score(record) }))
      .sort((a, b) => b.points - a.points)
      .slice(0, limit)
      .map(({ record }) => record);

    let favoriteIds = new Set<string>();
    if (req.user && ranked.length > 0) {
      const favorites = await prisma.favorite.findMany({
        where: { userId: req.user.id, productId: { in: ranked.map((r) => r.id) } },
        select: { productId: true },
      });
      favoriteIds = new Set(favorites.map((f) => f.productId));
    }

    res.json({
      success: true,
      data: ranked.map((record) => ({
        ...serializeProduct(record),
        isInFavorite: favoriteIds.has(record.id),
      })),
    });
  }),
);

// ── Protected writes ──────────────────────────────────────────────────────

/** POST /api/products — create a listing. */
router.post(
  '/',
  authenticate,
  requirePermission('product:create'),
  validate(productCreateSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as ReturnType<typeof productCreateSchema.parse>;
    const publishRights = can({ role: req.user!.role }, 'product:publish');
    const status = input.status ?? (publishRights ? 'ACTIVE' : 'PENDING');

    const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
    if (!category || !category.active) throw badRequest('Unknown or inactive category');

    const finalSlug = await ensureUniqueSlug(input.title);

    const record = await prisma.product.create({
      data: {
        title: input.title,
        slug: finalSlug,
        description: input.description,
        price: input.price,
        currency: input.currency ?? 'RWF',
        categoryId: category.id,
        status,
        featured: input.featured && publishRights ? true : false,
        featuredAt: input.featured && publishRights ? new Date() : null,
        publishedAt: status === 'ACTIVE' ? new Date() : null,
        expiresAt: input.expiresAt ?? null,
        province: input.province ?? null,
        district: input.district ?? null,
        sector: input.sector ?? null,
        address: input.address ?? null,
        contactName: input.contactName ?? req.user!.name,
        contactPhone: input.contactPhone ?? null,
        contactEmail: input.contactEmail || req.user!.email,
        images: {
          create: input.images.map((image, index) => ({
            url: image.url,
            publicId: image.publicId ?? null,
            alt: image.alt ?? null,
            sortOrder: image.sortOrder ?? index,
          })),
        },
        attributes: {
          create: input.attributes.map((attribute) => ({
            key: attribute.key,
            value: attribute.value,
            label: attribute.label ?? null,
          })),
        },
      },
      include: includeFull,
    });

    await audit(req, 'product.create', 'Product', record.id, { title: record.title, status });
    res.status(201).json({ success: true, data: serializeProduct(record) });
  }),
);

async function ensureUniqueSlug(title: string): Promise<string> {
  const base = uniqueSlug(title, () => true);
  let candidate = base;
  for (let i = 2; i < 500; i++) {
    const existing = await prisma.product.findUnique({ where: { slug: candidate } });
    if (!existing) return candidate;
    candidate = `${base}-${i}`;
  }
  return `${base}-${Date.now()}`;
}

/** PATCH /api/products/:id — edit a listing. */
router.patch(
  '/:id',
  authenticate,
  requirePermission('product:update'),
  validate(productUpdateSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.product.findUnique({ where: { id: req.params.id! } });
    if (!existing) throw notFound('Product not found');

    const input = req.body as ReturnType<typeof productUpdateSchema.parse>;

    if (input.categoryId) {
      const category = await prisma.category.findUnique({ where: { id: input.categoryId } });
      if (!category) throw badRequest('Unknown category');
    }

    if (input.status && !canTransitionProduct(existing.status, input.status)) {
      throw badRequest(`Cannot move a listing from ${existing.status} to ${input.status}`);
    }
    if (input.status === 'ACTIVE' && !can({ role: req.user!.role }, 'product:publish')) {
      throw forbidden('You do not have permission to publish listings');
    }

    const { images, attributes, ...data } = input;

    const record = await prisma.product.update({
      where: { id: existing.id },
      data: {
        ...data,
        expiresAt: input.expiresAt === undefined ? undefined : input.expiresAt,
        publishedAt:
          input.status === 'ACTIVE' && existing.status !== 'ACTIVE'
            ? new Date()
            : undefined,
        ...(images
          ? {
              images: {
                deleteMany: images.some((image) => image.id)
                  ? { id: { notIn: images.filter((i) => i.id).map((i) => i.id!) } }
                  : {},
                ...(images.length
                  ? {
                      create: images
                        .filter((image) => !image.id)
                        .map((image, index) => ({
                          url: image.url,
                          publicId: image.publicId ?? null,
                          alt: image.alt ?? null,
                          sortOrder: image.sortOrder ?? index,
                        })),
                    }
                  : {}),
              },
            }
          : {}),
        ...(attributes
          ? {
              attributes: {
                deleteMany: {},
                create: attributes.map((attribute) => ({
                  key: attribute.key,
                  value: attribute.value,
                  label: attribute.label ?? null,
                })),
              },
            }
          : {}),
      },
      include: includeFull,
    });

    await audit(req, 'product.update', 'Product', record.id, { title: record.title });
    res.json({ success: true, data: serializeProduct(record) });
  }),
);

/** PATCH /api/products/:id/status — publish / unpublish / expire. */
router.patch(
  '/:id/status',
  authenticate,
  requirePermission('product:publish'),
  asyncHandler(async (req, res) => {
    const status = req.body?.status as string | undefined;
    if (!['DRAFT', 'PENDING', 'ACTIVE', 'EXPIRED', 'REJECTED'].includes(status ?? '')) {
      throw badRequest('Invalid status');
    }

    const existing = await prisma.product.findUnique({ where: { id: req.params.id! } });
    if (!existing) throw notFound('Product not found');
    if (!canTransitionProduct(existing.status, status as never)) {
      throw badRequest(`Cannot move a listing from ${existing.status} to ${status}`);
    }

    const record = await prisma.product.update({
      where: { id: existing.id },
      data: {
        status: status as never,
        publishedAt: status === 'ACTIVE' && existing.publishedAt === null ? new Date() : undefined,
      },
      include: includeFull,
    });

    await audit(req, 'product.status', 'Product', record.id, {
      from: existing.status,
      to: status,
    });
    res.json({ success: true, data: serializeProduct(record) });
  }),
);

/** PATCH /api/products/:id/feature — toggle homepage featuring. */
router.patch(
  '/:id/feature',
  authenticate,
  requirePermission('product:publish'),
  asyncHandler(async (req, res) => {
    const featured = Boolean(req.body?.featured);
    const existing = await prisma.product.findUnique({ where: { id: req.params.id! } });
    if (!existing) throw notFound('Product not found');

    const record = await prisma.product.update({
      where: { id: existing.id },
      data: { featured, featuredAt: featured ? new Date() : null },
      include: includeFull,
    });

    await audit(req, 'product.feature', 'Product', record.id, { featured });
    res.json({ success: true, data: serializeProduct(record) });
  }),
);

/** DELETE /api/products/:id */
router.delete(
  '/:id',
  authenticate,
  requirePermission('product:delete'),
  asyncHandler(async (req, res) => {
    const existing = await prisma.product.findUnique({
      where: { id: req.params.id! },
      include: { images: true },
    });
    if (!existing) throw notFound('Product not found');

    await prisma.$transaction([
      prisma.productImage.deleteMany({ where: { productId: existing.id } }),
      prisma.productAttribute.deleteMany({ where: { productId: existing.id } }),
      prisma.favorite.deleteMany({ where: { productId: existing.id } }),
      prisma.advertisement.deleteMany({ where: { productId: existing.id } }),
      prisma.listingReport.deleteMany({ where: { productId: existing.id } }),
      prisma.inquiry.updateMany({
        where: { productId: existing.id },
        data: { productId: null },
      }),
      prisma.product.delete({ where: { id: existing.id } }),
    ]);

    for (const image of existing.images) {
      if (image.publicId) void removeImage(image.publicId);
    }

    await audit(req, 'product.delete', 'Product', existing.id, { title: existing.title });
    res.json({ success: true, data: { id: existing.id } });
  }),
);

/** POST /api/products/:id/images — upload an image for a listing. */
router.post(
  '/:id/images',
  authenticate,
  requirePermission('product:update'),
  upload.single('image'),
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('Attach an image field named "image"');

    const existing = await prisma.product.findUnique({
      where: { id: req.params.id! },
      include: { images: true },
    });
    if (!existing) throw notFound('Product not found');

    const stored = await storeImage(req.file.buffer, req.file.originalname);
    const count = existing.images.length;

    const image = await prisma.productImage.create({
      data: {
        productId: existing.id,
        url: stored.url,
        publicId: stored.publicId,
        alt: existing.title,
        sortOrder: count,
      },
    });

    await audit(req, 'product.image.add', 'Product', existing.id, { url: stored.url });
    res.status(201).json({ success: true, data: serializeProductImage(image) });
  }),
);

/** DELETE /api/products/:id/images/:imageId */
router.delete(
  '/:id/images/:imageId',
  authenticate,
  requirePermission('product:update'),
  asyncHandler(async (req, res) => {
    const image = await prisma.productImage.findUnique({
      where: { id: req.params.imageId! },
    });
    if (!image || image.productId !== req.params.id) throw notFound('Image not found');

    await prisma.productImage.delete({ where: { id: image.id } });
    if (image.publicId) void removeImage(image.publicId);

    await audit(req, 'product.image.remove', 'Product', image.productId, { imageId: image.id });
    res.json({ success: true, data: { id: image.id } });
  }),
);

export default router;
