import { z } from 'zod';
import {
  AD_STATUSES,
  AD_TYPES,
  INQUIRY_STATUSES,
  PRODUCT_STATUSES,
  SORT_OPTIONS,
  USER_ROLES,
  USER_STATUSES,
} from '@qmr/shared-types';

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

export const emailSchema = z
  .string()
  .trim()
  .min(5, 'Email is required')
  .max(254, 'Email is too long')
  .email('Enter a valid email address');

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const phoneSchema = z
  .string()
  .trim()
  .min(9, 'Enter a valid phone number')
  .max(20, 'Phone number is too long')
  .regex(/^[+0-9\s()-]+$/, 'Phone number contains invalid characters');

export const nameSchema = z
  .string()
  .trim()
  .min(2, 'Name must be at least 2 characters')
  .max(120, 'Name is too long');

export const slugSchema = z
  .string()
  .trim()
  .min(2)
  .max(90)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Invalid slug');

export const priceSchema = z
  .number({ invalid_type_error: 'Price must be a number' })
  .min(0, 'Price cannot be negative')
  .max(1_000_000_000_000, 'Price is too large');

export const idSchema = z.string().trim().min(1).max(64);

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  phone: phoneSchema.optional().or(z.literal('').transform(() => undefined)),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: passwordSchema,
  confirmPassword: z.string().min(1, 'Please confirm your password'),
}).refine((v) => v.password === v.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const refreshSchema = z.object({
  refreshToken: z.string().min(10).optional(),
});
export type RefreshInput = z.infer<typeof refreshSchema>;

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

export const attributeValueSchema = z.object({
  key: z.string().trim().min(1).max(60),
  value: z.string().trim().max(500),
  label: z.string().trim().max(120).optional(),
});

export const productImageInputSchema = z.object({
  id: idSchema.optional(),
  url: z.string().trim().min(1).max(500),
  publicId: z.string().trim().max(200).optional().nullable(),
  alt: z.string().trim().max(200).optional().nullable(),
  sortOrder: z.number().int().min(0).max(500).optional(),
});

export const productBaseSchema = z.object({
  title: z.string().trim().min(4, 'Title must be at least 4 characters').max(160),
  description: z
    .string()
    .trim()
    .min(20, 'Description must be at least 20 characters')
    .max(8000),
  price: priceSchema,
  currency: z.string().trim().min(3).max(6).default('RWF'),
  categoryId: idSchema,
  province: z.string().trim().max(80).optional().nullable(),
  district: z.string().trim().max(80).optional().nullable(),
  sector: z.string().trim().max(80).optional().nullable(),
  address: z.string().trim().max(240).optional().nullable(),
  contactName: z.string().trim().max(120).optional().nullable(),
  contactPhone: z.string().trim().max(30).optional().nullable(),
  contactEmail: z.string().trim().email().max(254).optional().nullable().or(z.literal('')),
  images: z.array(productImageInputSchema).max(20).default([]),
  attributes: z.array(attributeValueSchema).max(60).default([]),
  featured: z.boolean().optional(),
  expiresAt: z.coerce.date().optional().nullable(),
});

export const productCreateSchema = productBaseSchema.extend({
  status: z.enum(PRODUCT_STATUSES).optional(),
});
export type ProductCreateInput = z.infer<typeof productCreateSchema>;

export const productUpdateSchema = productBaseSchema.partial().extend({
  status: z.enum(PRODUCT_STATUSES).optional(),
  featured: z.boolean().optional(),
});
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;

export const productQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(60).default(12),
  q: z.string().trim().max(120).optional(),
  category: z.string().trim().max(90).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  province: z.string().trim().max(80).optional(),
  district: z.string().trim().max(80).optional(),
  sort: z.enum(SORT_OPTIONS).default('newest'),
  featured: z
    .union([z.literal('true'), z.literal('false'), z.boolean()])
    .transform((v) => v === true || v === 'true')
    .optional(),
  status: z.enum(PRODUCT_STATUSES).optional(),
});
export type ProductQueryInput = z.infer<typeof productQuerySchema>;

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export const attributeDefSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(/^[a-zA-Z0-9_]+$/, 'Attribute keys may only contain letters, numbers and underscores'),
  label: z.string().trim().min(1).max(120),
  type: z.enum(['TEXT', 'NUMBER', 'BOOLEAN', 'SELECT']),
  required: z.boolean().optional(),
  unit: z.string().trim().max(24).optional(),
  options: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
});

export const categoryCreateSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: slugSchema.optional(),
  description: z.string().trim().max(600).optional().nullable(),
  icon: z.string().trim().max(60).optional().nullable(),
  image: z.string().trim().max(500).optional().nullable(),
  parentId: idSchema.optional().nullable(),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(9999).default(0),
  attributeDefs: z.array(attributeDefSchema).max(40).default([]),
});
export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;

export const categoryUpdateSchema = categoryCreateSchema.partial();
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;

// ---------------------------------------------------------------------------
// Inquiries
// ---------------------------------------------------------------------------

export const inquiryCreateSchema = z.object({
  productId: idSchema.optional(),
  name: nameSchema,
  email: emailSchema,
  phone: phoneSchema,
  message: z.string().trim().max(2000).optional().nullable(),
});
export type InquiryCreateInput = z.infer<typeof inquiryCreateSchema>;

export const inquiryUpdateSchema = z.object({
  status: z.enum(INQUIRY_STATUSES).optional(),
  adminReply: z.string().trim().max(4000).optional().nullable(),
});
export type InquiryUpdateInput = z.infer<typeof inquiryUpdateSchema>;

export const inquiryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(INQUIRY_STATUSES).optional(),
  q: z.string().trim().max(120).optional(),
  productId: idSchema.optional(),
});
export type InquiryQueryInput = z.infer<typeof inquiryQuerySchema>;

// ---------------------------------------------------------------------------
// Advertisements
// ---------------------------------------------------------------------------

export const advertisementCreateSchema = z.object({
  productId: idSchema,
  type: z.enum(AD_TYPES).default('STANDARD'),
  status: z.enum(AD_STATUSES).default('PENDING'),
  startsAt: z.coerce.date(),
  endsAt: z.coerce.date(),
  amount: z.number().min(0).max(1_000_000_000).optional().nullable(),
  notes: z.string().trim().max(2000).optional().nullable(),
});
export type AdvertisementCreateInput = z.infer<typeof advertisementCreateSchema>;

export const advertisementUpdateSchema = advertisementCreateSchema.partial();
export type AdvertisementUpdateInput = z.infer<typeof advertisementUpdateSchema>;

// ---------------------------------------------------------------------------
// Users & administration
// ---------------------------------------------------------------------------

export const userUpdateSchema = z.object({
  name: nameSchema.optional(),
  phone: phoneSchema.optional().nullable(),
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
});
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;

export const settingsUpdateSchema = z.object({
  settings: z
    .array(
      z.object({
        key: z.string().trim().min(1).max(80),
        value: z.unknown(),
        group: z.string().trim().max(40).optional(),
      }),
    )
    .min(1)
    .max(100),
});
export type SettingsUpdateInput = z.infer<typeof settingsUpdateSchema>;

// ---------------------------------------------------------------------------
// Shared query helpers
// ---------------------------------------------------------------------------

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginationInput = z.infer<typeof paginationSchema>;

/** Flatten a ZodError into `{ field: [messages] }` for API responses. */
export function formatZodErrors(error: z.ZodError): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_';
    (errors[key] ||= []).push(issue.message);
  }
  return errors;
}
