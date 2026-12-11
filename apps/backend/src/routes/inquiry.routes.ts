import { Router } from 'express';
import { inquiryCreateSchema } from '@qmr/shared-validation';
import prisma from '../lib/prisma';
import { asyncHandler, notFound, validate } from '../lib/errors';
import { inquiryLimiter } from '../middleware/rateLimit';
import { optionalAuthenticate } from '../middleware/authenticate';
import { serializeInquiry } from '../lib/serialize';
import { sendInquiryNotification, isMailConfigured } from '../lib/mailer';
import { env } from '../config/env';
import { logger } from '../lib/logger';

const router = Router();

/**
 * POST /api/inquiries — "I'm Interested" form.
 * The inquiry is always persisted first; email failure is recorded so the
 * administrator can retry it from the dashboard.
 */
router.post(
  '/',
  inquiryLimiter,
  optionalAuthenticate,
  validate(inquiryCreateSchema),
  asyncHandler(async (req, res) => {
    const input = req.body as ReturnType<typeof inquiryCreateSchema.parse>;

    let product = null;
    if (input.productId) {
      product = await prisma.product.findUnique({ where: { id: input.productId } });
      if (!product) throw notFound('The selected product no longer exists');
    }

    const inquiry = await prisma.inquiry.create({
      data: {
        productId: product?.id ?? null,
        name: input.name,
        email: input.email.toLowerCase(),
        phone: input.phone,
        message: input.message ?? null,
      },
      include: { product: true },
    });

    // Notify administrators (dashboard entry is created either way).
    let emailError: string | null = null;
    if (isMailConfigured()) {
      try {
        await sendInquiryNotification({
          inquiryId: inquiry.id,
          customerName: inquiry.name,
          customerEmail: inquiry.email,
          customerPhone: inquiry.phone,
          message: inquiry.message,
          productTitle: product?.title ?? null,
          productPrice: product ? Number(product.price) : null,
          productUrl: product ? `${env.CORS_ORIGIN}/product/${product.slug}` : null,
        });
        await prisma.inquiry.update({ where: { id: inquiry.id }, data: { emailSent: true } });
      } catch (error) {
        emailError = error instanceof Error ? error.message : 'Email delivery failed';
        await prisma.inquiry
          .update({ where: { id: inquiry.id }, data: { emailError } })
          .catch(() => undefined);
        logger.warn('inquiry email failed', { inquiryId: inquiry.id, emailError });
      }
    } else {
      emailError = 'Email not configured';
      await prisma.inquiry
        .update({ where: { id: inquiry.id }, data: { emailError } })
        .catch(() => undefined);
    }

    await prisma.appNotification.create({
      data: {
        type: 'INQUIRY',
        title: 'New customer inquiry',
        body: `${inquiry.name} is interested in ${product?.title ?? 'a listing'}`,
        link: `/admin/inquiries`,
      },
    });

    res.status(201).json({
      success: true,
      data: { ...serializeInquiry({ ...inquiry, emailSent: !emailError, emailError }) },
    });
  }),
);

export default router;
