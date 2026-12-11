import { Router } from 'express';
import { categoryCreateSchema, categoryUpdateSchema } from '@qmr/shared-validation';
import { uniqueSlug } from '@qmr/shared-utils';
import prisma from '../lib/prisma';
import { asyncHandler, conflict, notFound, validate } from '../lib/errors';
import { authenticate } from '../middleware/authenticate';
import { requirePermission } from '../middleware/authorize';
import { serializeCategory } from '../lib/serialize';
import { audit } from '../lib/audit';

const router = Router();

/** GET /api/categories — active categories (staff may include inactive). */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const includeInactive = req.query.includeInactive === 'true' && req.permissions?.includes('category:manage');

    const categories = await prisma.category.findMany({
      where: includeInactive ? {} : { active: true },
      orderBy: { sortOrder: 'asc' },
      include: { _count: { select: { products: { where: { status: 'ACTIVE' } } } } },
    });

    res.json({ success: true, data: categories.map(serializeCategory) });
  }),
);

/** GET /api/categories/:slug */
router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const category = await prisma.category.findUnique({
      where: { slug: req.params.slug! },
      include: { _count: { select: { products: { where: { status: 'ACTIVE' } } } } },
    });
    if (!category) throw notFound('Category not found');
    res.json({ success: true, data: serializeCategory(category) });
  }),
);

/** POST /api/categories */
router.post(
  '/',
  authenticate,
  requirePermission('category:manage'),
  validate(categoryCreateSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as ReturnType<typeof categoryCreateSchema.parse>;
    const slug = input.slug ?? uniqueSlug(input.name, () => true);

    const existing = await prisma.category.findUnique({ where: { slug } });
    if (existing) throw conflict(`A category with the slug "${slug}" already exists`);

    const category = await prisma.category.create({
      data: {
        name: input.name,
        slug,
        description: input.description ?? null,
        icon: input.icon ?? null,
        image: input.image ?? null,
        parentId: input.parentId ?? null,
        active: input.active ?? true,
        sortOrder: input.sortOrder ?? 0,
        attributeDefs: input.attributeDefs ?? [],
      },
      include: { _count: { select: { products: true } } },
    });

    await audit(req, 'category.create', 'Category', category.id, { name: category.name });
    res.status(201).json({ success: true, data: serializeCategory(category) });
  }),
);

/** PATCH /api/categories/:id */
router.patch(
  '/:id',
  authenticate,
  requirePermission('category:manage'),
  validate(categoryUpdateSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.category.findUnique({ where: { id: req.params.id! } });
    if (!existing) throw notFound('Category not found');

    const input = req.body as ReturnType<typeof categoryUpdateSchema.parse>;

    if (input.slug && input.slug !== existing.slug) {
      const clash = await prisma.category.findUnique({ where: { slug: input.slug } });
      if (clash) throw conflict('That slug is already in use');
    }

    const category = await prisma.category.update({
      where: { id: existing.id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.icon !== undefined ? { icon: input.icon } : {}),
        ...(input.image !== undefined ? { image: input.image } : {}),
        ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
        ...(input.attributeDefs !== undefined ? { attributeDefs: input.attributeDefs } : {}),
      },
      include: { _count: { select: { products: true } } },
    });

    await audit(req, 'category.update', 'Category', category.id, { name: category.name });
    res.json({ success: true, data: serializeCategory(category) });
  }),
);

/** DELETE /api/categories/:id */
router.delete(
  '/:id',
  authenticate,
  requirePermission('category:manage'),
  asyncHandler(async (req, res) => {
    const existing = await prisma.category.findUnique({
      where: { id: req.params.id! },
      include: { _count: { select: { products: true } }, children: true },
    });
    if (!existing) throw notFound('Category not found');

    if (existing._count.products > 0) {
      throw conflict('Cannot delete a category that still has listings. Move or delete them first.');
    }
    if (existing.children.length > 0) {
      throw conflict('Cannot delete a category that has subcategories.');
    }

    await prisma.category.delete({ where: { id: existing.id } });
    await audit(req, 'category.delete', 'Category', existing.id, { name: existing.name });
    res.json({ success: true, data: { id: existing.id } });
  }),
);

export default router;
