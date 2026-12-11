import { Router } from 'express';
import { inquiryQuerySchema, inquiryUpdateSchema } from '@qmr/shared-validation';
import type { InquiryQueryInput } from '@qmr/shared-validation';
import prisma from '../../lib/prisma';
import { asyncHandler, notFound, validate } from '../../lib/errors';
import { authenticate } from '../../middleware/authenticate';
import { requirePermission } from '../../middleware/authorize';
import { serializeInquiry } from '../../lib/serialize';
import { sendInquiryNotification, sendInquiryReply, isMailConfigured } from '../../lib/mailer';
import { audit } from '../../lib/audit';
import { env } from '../../config/env';

const router = Router();

router.use(authenticate, requirePermission('inquiry:manage'));

/** GET /api/admin/inquiries — searchable, filterable, paginated. */
router.get(
  '/',
  validate(inquiryQuerySchema, 'query'),
  asyncHandler(async (req, res) => {
    const query = req.query as unknown as InquiryQueryInput;

    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.productId ? { productId: query.productId } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' as const } },
              { email: { contains: query.q, mode: 'insensitive' as const } },
              { phone: { contains: query.q } },
              { message: { contains: query.q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [total, records] = await Promise.all([
      prisma.inquiry.count({ where }),
      prisma.inquiry.findMany({
        where,
        include: { product: { include: { images: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);

    res.json({
      success: true,
      data: {
        items: records.map((record) => serializeInquiry(record)),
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

/** PATCH /api/admin/inquiries/:id — update status / internal reply. */
router.patch(
  '/:id',
  validate(inquiryUpdateSchema),
  asyncHandler(async (req, res) => {
    const existing = await prisma.inquiry.findUnique({ where: { id: req.params.id! } });
    if (!existing) throw notFound('Inquiry not found');

    const input = req.body as ReturnType<typeof inquiryUpdateSchema.parse>;
    const record = await prisma.inquiry.update({
      where: { id: existing.id },
      data: input,
      include: { product: { include: { images: true } } },
    });

    await audit(req, 'inquiry.update', 'Inquiry', record.id, { status: record.status });
    res.json({ success: true, data: serializeInquiry(record) });
  }),
);

/** POST /api/admin/inquiries/:id/reply — email the customer. */
router.post(
  '/:id/reply',
  asyncHandler(async (req, res) => {
    const reply = String(req.body?.reply ?? '').trim();
    if (reply.length < 2) {
      res.status(400).json({ success: false, message: 'Write a reply first', code: 'BAD_REQUEST' });
      return;
    }

    const existing = await prisma.inquiry.findUnique({
      where: { id: req.params.id! },
      include: { product: true },
    });
    if (!existing) throw notFound('Inquiry not found');

    let emailError: string | null = null;
    if (isMailConfigured()) {
      try {
        await sendInquiryReply(
          {
            customerName: existing.name,
            customerEmail: existing.email,
            productTitle: existing.product?.title ?? null,
          },
          reply,
        );
      } catch (error) {
        emailError = error instanceof Error ? error.message : 'Email delivery failed';
      }
    } else {
      emailError = 'Email not configured';
    }

    const record = await prisma.inquiry.update({
      where: { id: existing.id },
      data: {
        adminReply: reply,
        status: 'CONTACTED',
        emailSent: emailError ? existing.emailSent : true,
        emailError,
      },
      include: { product: { include: { images: true } } },
    });

    await audit(req, 'inquiry.reply', 'Inquiry', record.id, { emailError: emailError ?? null });
    res.json({ success: true, data: serializeInquiry(record) });
  }),
);

/** POST /api/admin/inquiries/:id/retry-email — resend a failed notification. */
router.post(
  '/:id/retry-email',
  asyncHandler(async (req, res) => {
    const existing = await prisma.inquiry.findUnique({
      where: { id: req.params.id! },
      include: { product: true },
    });
    if (!existing) throw notFound('Inquiry not found');
    if (!isMailConfigured()) {
      res.status(400).json({
        success: false,
        message: 'Email delivery is not configured. Add RESEND_API_KEY or SMTP settings in .env.',
        code: 'MAIL_NOT_CONFIGURED',
      });
      return;
    }

    let emailError: string | null = null;
    try {
      await sendInquiryNotification({
        inquiryId: existing.id,
        customerName: existing.name,
        customerEmail: existing.email,
        customerPhone: existing.phone,
        message: existing.message,
        productTitle: existing.product?.title ?? null,
        productPrice: existing.product ? Number(existing.product.price) : null,
        productUrl: existing.product
          ? `${env.CORS_ORIGIN}/product/${existing.product.slug}`
          : null,
      });
    } catch (error) {
      emailError = error instanceof Error ? error.message : 'Email delivery failed';
    }

    const record = await prisma.inquiry.update({
      where: { id: existing.id },
      data: { emailSent: !emailError, emailError },
      include: { product: { include: { images: true } } },
    });

    await audit(req, 'inquiry.retry_email', 'Inquiry', record.id, { ok: !emailError });
    res.json({ success: true, data: serializeInquiry(record) });
  }),
);

/** DELETE /api/admin/inquiries/:id */
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.inquiry.findUnique({ where: { id: req.params.id! } });
    if (!existing) throw notFound('Inquiry not found');

    await prisma.inquiry.delete({ where: { id: existing.id } });
    await audit(req, 'inquiry.delete', 'Inquiry', existing.id, { email: existing.email });
    res.json({ success: true, data: { id: existing.id } });
  }),
);

export default router;
