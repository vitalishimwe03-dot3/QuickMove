import rateLimit from 'express-rate-limit';
import { isTest } from '../config/env';

const disabled = isTest;

export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: disabled ? 10_000 : 600,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please slow down.', code: 'RATE_LIMITED' },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: disabled ? 10_000 : 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many sign-in attempts. Try again later.', code: 'RATE_LIMITED' },
});

export const inquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: disabled ? 10_000 : 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many inquiries submitted. Please try again later.', code: 'RATE_LIMITED' },
});

export const uploadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: disabled ? 10_000 : 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message: 'Too many uploads. Please wait a moment.', code: 'RATE_LIMITED' },
});
