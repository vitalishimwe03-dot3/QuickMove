import nodemailer from 'nodemailer';
import { inquiryNotificationEmail, inquiryReplyEmail } from '@qmr/business-logic';
import { env } from '../config/env';
import logger from './logger';

export class MailNotConfiguredError extends Error {
  constructor() {
    super('Email delivery is not configured. Add RESEND_API_KEY or SMTP_* settings in .env.');
    this.name = 'MailNotConfiguredError';
  }
}

export interface SendMailInput {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
}

export function isMailConfigured(): boolean {
  return Boolean(env.RESEND_API_KEY || (env.SMTP_HOST && env.SMTP_USER));
}

async function sendViaResend(input: SendMailInput): Promise<void> {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.SMTP_FROM,
      to: Array.isArray(input.to) ? input.to : [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`Resend API error ${response.status}: ${body.slice(0, 300)}`);
  }
}

async function sendViaSmtp(input: SendMailInput): Promise<void> {
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  await transport.sendMail({
    from: env.SMTP_FROM,
    to: input.to,
    subject: input.subject,
    html: input.html,
    text: input.text,
  });
}

/** Send an email through Resend (preferred) or SMTP. Throws when unconfigured. */
export async function sendMail(input: SendMailInput): Promise<void> {
  if (!isMailConfigured()) throw new MailNotConfiguredError();

  if (env.RESEND_API_KEY) {
    await sendViaResend(input);
    return;
  }
  await sendViaSmtp(input);
}

export interface InquiryNotificationContext {
  inquiryId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  message?: string | null;
  productTitle?: string | null;
  productPrice?: number | null;
  productUrl?: string | null;
}

const FORMSPREE_INQUIRY_ENDPOINT = 'https://formspree.io/f/meakljke';

/** Notify the administrator about a new inquiry. Never contains secrets. */
export async function sendInquiryNotification(ctx: InquiryNotificationContext): Promise<void> {
  const { subject } = inquiryNotificationEmail(ctx);
  const message = [
    ctx.message?.trim(),
    ctx.productTitle ? `Listing: ${ctx.productTitle}` : '',
    ctx.productPrice != null ? `Price: ${ctx.productPrice}` : '',
    ctx.productUrl ? `Listing URL: ${ctx.productUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const response = await fetch(FORMSPREE_INQUIRY_ENDPOINT, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        _subject: subject,
        _replyto: ctx.customerEmail,
        inquiry_id: ctx.inquiryId,
        name: ctx.customerName,
        email: ctx.customerEmail,
        phone: ctx.customerPhone,
        product: ctx.productTitle ?? '',
        message: message || 'No message provided.',
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Formspree API error ${response.status}: ${detail.slice(0, 300)}`);
    }
  } catch (error) {
    logger.warn('Inquiry notification email failed', {
      inquiryId: ctx.inquiryId,
      reason: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

/** Reply from the administrator to the customer. */
export async function sendInquiryReply(
  ctx: { customerName: string; customerEmail: string; productTitle?: string | null },
  reply: string,
): Promise<void> {
  const { subject, html, text } = inquiryReplyEmail(ctx, reply);
  await sendMail({ to: ctx.customerEmail, subject, html, text });
}
