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

/** Notify the administrator about a new inquiry. Never contains secrets. */
export async function sendInquiryNotification(ctx: InquiryNotificationContext): Promise<void> {
  const recipients = [env.ADMIN_NOTIFICATION_EMAIL, 'admin@quickmoverwanda.rw'].filter(
    (value, index, list) => value && list.indexOf(value) === index,
  ) as string[];

  const { subject, html, text } = inquiryNotificationEmail(ctx);
  try {
    await sendMail({ to: recipients, subject, html, text });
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
