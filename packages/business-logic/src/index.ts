import type {
  AttributeDefinition,
  Permission,
  Product,
  ProductStatus,
  Advertisement,
  AdStatus,
  UserRole,
  User,
} from '@qmr/shared-types';
import { ROLE_PERMISSIONS } from '@qmr/shared-types';

// ---------------------------------------------------------------------------
// RBAC
// ---------------------------------------------------------------------------

export function rolePermissions(role: UserRole): readonly Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export function isAdminRole(role: UserRole): boolean {
  return role === 'SUPER_ADMIN' || role === 'ADMIN' || role === 'CONTENT_MANAGER';
}

/** Backend + frontend permission check. The backend is authoritative. */
export function can(
  actor: { role: UserRole } | null | undefined,
  permission: Permission,
): boolean {
  if (!actor) return false;
  return rolePermissions(actor.role).includes(permission);
}

export function canAll(actor: { role: UserRole } | null | undefined, permissions: Permission[]): boolean {
  return permissions.every((p) => can(actor, p));
}

export function canAny(actor: { role: UserRole } | null | undefined, permissions: Permission[]): boolean {
  return permissions.some((p) => can(actor, p));
}

export const ROLE_LABELS: Record<UserRole, string> = {
  SUPER_ADMIN: 'Super Administrator',
  ADMIN: 'Administrator',
  CONTENT_MANAGER: 'Content Manager',
  CUSTOMER: 'Customer',
};

// ---------------------------------------------------------------------------
// Product status lifecycle
// ---------------------------------------------------------------------------

export const PRODUCT_STATUS_TRANSITIONS: Record<ProductStatus, ProductStatus[]> = {
  DRAFT: ['PENDING', 'ACTIVE'],
  PENDING: ['ACTIVE', 'REJECTED', 'DRAFT'],
  ACTIVE: ['EXPIRED', 'DRAFT', 'PENDING'],
  EXPIRED: ['ACTIVE', 'DRAFT'],
  REJECTED: ['DRAFT', 'PENDING'],
};

export function canTransitionProduct(from: ProductStatus, to: ProductStatus): boolean {
  if (from === to) return true;
  return PRODUCT_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isProductVisible(product: Pick<Product, 'status' | 'expiresAt'>, now = new Date()): boolean {
  if (product.status !== 'ACTIVE') return false;
  if (product.expiresAt && new Date(product.expiresAt) < now) return false;
  return true;
}

// ---------------------------------------------------------------------------
// Advertisement scheduling
// ---------------------------------------------------------------------------

export const AD_STATUS_TRANSITIONS: Record<AdStatus, AdStatus[]> = {
  PENDING: ['ACTIVE', 'REJECTED'],
  ACTIVE: ['PAUSED', 'EXPIRED', 'REJECTED'],
  PAUSED: ['ACTIVE', 'EXPIRED'],
  REJECTED: ['PENDING'],
  EXPIRED: ['ACTIVE', 'PENDING'],
};

export function canTransitionAd(from: AdStatus, to: AdStatus): boolean {
  if (from === to) return true;
  return AD_STATUS_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isAdRunning(ad: Pick<Advertisement, 'status' | 'startsAt' | 'endsAt'>, now = new Date()): boolean {
  if (ad.status !== 'ACTIVE') return false;
  return new Date(ad.startsAt) <= now && new Date(ad.endsAt) >= now;
}

/** Remaining days before an advertisement expires (never negative). */
export function adDaysRemaining(ad: Pick<Advertisement, 'endsAt'>, now = new Date()): number {
  const ms = new Date(ad.endsAt).getTime() - now.getTime();
  if (ms <= 0) return 0;
  return Math.ceil(ms / 86_400_000);
}

// ---------------------------------------------------------------------------
// Dynamic product attributes
// ---------------------------------------------------------------------------

export interface AttributeValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

/** Validate submitted attribute values against a category's definitions. */
export function validateAttributeValues(
  defs: AttributeDefinition[],
  values: Array<{ key: string; value: string }>,
): AttributeValidationResult {
  const errors: Record<string, string> = {};
  const byKey = new Map(values.map((v) => [v.key, v.value]));

  for (const def of defs) {
    const raw = byKey.get(def.key);
    const missing = raw === undefined || raw.trim() === '';

    if (def.required && missing) {
      errors[def.key] = `${def.label} is required`;
      continue;
    }
    if (missing) continue;

    const value = raw!.trim();
    if (def.type === 'NUMBER' && Number.isNaN(Number(value))) {
      errors[def.key] = `${def.label} must be a number`;
    }
    if (def.type === 'BOOLEAN' && !['true', 'false'].includes(value.toLowerCase())) {
      errors[def.key] = `${def.label} must be true or false`;
    }
    if (def.type === 'SELECT' && def.options?.length && !def.options.includes(value)) {
      errors[def.key] = `${def.label} must be one of: ${def.options.join(', ')}`;
    }
    if (def.type === 'TEXT' && value.length > 500) {
      errors[def.key] = `${def.label} is too long`;
    }
  }

  const unknown = values.filter((v) => !defs.some((d) => d.key === v.key));
  for (const extra of unknown) {
    errors[extra.key] = `Unknown attribute "${extra.key}"`;
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

/** Merge stored attributes with category definitions for display. */
export function decorateAttributes(
  defs: AttributeDefinition[],
  stored: Array<{ key: string; value: string; label?: string | null }>,
): Array<{ key: string; label: string; value: string; type: string; unit?: string }> {
  const storedMap = new Map(stored.map((s) => [s.key, s.value]));
  return defs.map((def) => ({
    key: def.key,
    label: def.label,
    value: storedMap.get(def.key) ?? '',
    type: def.type,
    unit: def.unit,
  }));
}

// ---------------------------------------------------------------------------
// Display helpers
// ---------------------------------------------------------------------------

export function formatLocation(product: {
  address?: string | null;
  sector?: string | null;
  district?: string | null;
  province?: string | null;
}): string {
  const parts = [product.address, product.sector, product.district, product.province].filter(
    (p): p is string => Boolean(p && p.trim()),
  );
  return parts.join(', ') || 'Rwanda';
}

export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join('');
}

// ---------------------------------------------------------------------------
// Email templates (pure functions — used by the backend mail service)
// ---------------------------------------------------------------------------

export interface InquiryMailContext {
  inquiryId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  message?: string | null;
  productTitle?: string | null;
  productPrice?: number | null;
  productUrl?: string | null;
}

export function inquiryNotificationEmail(ctx: InquiryMailContext): { subject: string; html: string; text: string } {
  const subject = `New inquiry${ctx.productTitle ? `: ${ctx.productTitle}` : ''} — Quick Move Rwanda`;
  const lines = [
    'A customer submitted an inquiry through Quick Move Rwanda.',
    '',
    `Name: ${ctx.customerName}`,
    `Email: ${ctx.customerEmail}`,
    `Phone: ${ctx.customerPhone}`,
    ctx.productTitle ? `Product: ${ctx.productTitle}` : null,
    ctx.productPrice != null ? `Price: ${ctx.productPrice.toLocaleString()} RWF` : null,
    ctx.productUrl ? `Link: ${ctx.productUrl}` : null,
    ctx.message ? `Message: ${ctx.message}` : null,
    '',
    `Reference: ${ctx.inquiryId}`,
    'Open the dashboard to reply or update the inquiry status.',
  ].filter(Boolean) as string[];
  const text = lines.join('\n');
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0f172a">
      <div style="background:#0d1f40;padding:16px 20px;border-radius:12px 12px 0 0">
        <h1 style="color:#fff;font-size:18px;margin:0">Quick Move Rwanda</h1>
        <p style="color:#fdb074;margin:4px 0 0;font-size:13px">New customer inquiry</p>
      </div>
      <div style="border:1px solid #e2e8f0;border-top:none;padding:20px;border-radius:0 0 12px 12px">
        <table style="width:100%;border-collapse:collapse;font-size:14px">
          ${lines
            .slice(1, -3)
            .map((line) => {
              const idx = line.indexOf(':');
              if (idx === -1) return `<tr><td colspan="2" style="padding:6px 0;color:#475569">${line}</td></tr>`;
              const label = line.slice(0, idx);
              const value = line.slice(idx + 1).trim();
              return `<tr><td style="padding:6px 0;color:#64748b;width:110px">${label}</td><td style="padding:6px 0;color:#0f172a">${value}</td></tr>`;
            })
            .join('')}
        </table>
        <p style="margin-top:16px;font-size:12px;color:#94a3b8">Reference ${ctx.inquiryId}</p>
      </div>
    </div>`.trim();
  return { subject, html, text };
}

export function inquiryReplyEmail(
  ctx: { customerName: string; productTitle?: string | null },
  reply: string,
): { subject: string; html: string; text: string } {
  const subject = `Re: your inquiry${ctx.productTitle ? ` about ${ctx.productTitle}` : ''} — Quick Move Rwanda`;
  const text = `Hello ${ctx.customerName},\n\n${reply}\n\n— Quick Move Rwanda team`;
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0f172a">
      <div style="background:#0d1f40;padding:16px 20px;border-radius:12px 12px 0 0">
        <h1 style="color:#fff;font-size:18px;margin:0">Quick Move Rwanda</h1>
      </div>
      <div style="border:1px solid #e2e8f0;border-top:none;padding:20px;border-radius:0 0 12px 12px">
        <p>Hello ${ctx.customerName},</p>
        <p style="white-space:pre-wrap">${reply}</p>
        <p style="color:#64748b;font-size:13px">— Quick Move Rwanda team</p>
      </div>
    </div>`.trim();
  return { subject, html, text };
}

/** Password reset email template (pure function). */
export interface PasswordResetEmailContext {
  customerName: string;
  resetUrl: string;
  expiresInMinutes: number;
}

export function passwordResetEmail(ctx: PasswordResetEmailContext): { subject: string; html: string; text: string } {
  const subject = `Reset your Quick Move Rwanda password`;
  const text = `Hello ${ctx.customerName},\n\nYou requested a password reset for your Quick Move Rwanda account.\n\nClick the link below to set a new password:\n${ctx.resetUrl}\n\nThis link expires in ${ctx.expiresInMinutes} minutes. If you didn't request this reset, you can safely ignore this email.\n\n— Quick Move Rwanda team`;
  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;color:#0f172a">
      <div style="background:#0d1f40;padding:16px 20px;border-radius:12px 12px 0 0">
        <h1 style="color:#fff;font-size:18px;margin:0">Quick Move Rwanda</h1>
        <p style="color:#fdb074;margin:4px 0 0;font-size:13px">Password reset</p>
      </div>
      <div style="border:1px solid #e2e8f0;border-top:none;padding:24px;border-radius:0 0 12px 12px">
        <p>Hello ${ctx.customerName},</p>
        <p>You requested a password reset for your Quick Move Rwanda account.</p>
        <p style="margin:20px 0">
          <a href="${ctx.resetUrl}" style="background:#0d1f40;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;font-weight:600">Reset your password</a>
        </p>
        <p style="font-size:13px;color:#64748b">This link expires in ${ctx.expiresInMinutes} minutes. If you didn't request this reset, you can safely ignore this email.</p>
        <p style="color:#64748b;font-size:13px">— Quick Move Rwanda team</p>
      </div>
    </div>`.trim();
  return { subject, html, text };
}
