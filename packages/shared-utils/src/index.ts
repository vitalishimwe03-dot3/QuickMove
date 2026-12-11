import type { PaginationMeta } from '@qmr/shared-types';

/** Convert an arbitrary string into a URL-safe slug. */
export function slugify(input: string): string {
  return input
    .toString()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90);
}

/** Append a numeric suffix until the slug satisfies `isUnique`. */
export function uniqueSlug(base: string, isUnique: (slug: string) => boolean): string {
  const root = slugify(base) || 'item';
  if (isUnique(root)) return root;
  for (let i = 2; i < 1000; i++) {
    const candidate = `${root}-${i}`;
    if (isUnique(candidate)) return candidate;
  }
  return `${root}-${Date.now()}`;
}

const RWF_FORMATTERS = new Map<string, Intl.NumberFormat>();

/** Format an amount as Rwandan Francs, e.g. `1,500,000 RWF`. */
export function formatPrice(amount: number, currency = 'RWF', locale = 'en-RW'): string {
  if (!Number.isFinite(amount)) return `0 ${currency}`;
  const key = `${locale}-${currency}`;
  let formatter = RWF_FORMATTERS.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    });
    RWF_FORMATTERS.set(key, formatter);
  }
  return formatter.format(amount);
}

/** Compact price for cards: 1.5M RWF, 250K RWF. */
export function formatCompactPrice(amount: number): string {
  if (!Number.isFinite(amount)) return '0 RWF';
  if (amount >= 1_000_000) return `${(amount / 1_000_000).toFixed(amount % 1_000_000 === 0 ? 0 : 1)}M RWF`;
  if (amount >= 1_000) return `${Math.round(amount / 1_000)}K RWF`;
  return `${amount} RWF`;
}

/** Human readable file size. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Compute pagination meta from page/pageSize/total. */
export function paginationMeta(page: number, pageSize: number, total: number): PaginationMeta {
  const safePage = Math.max(1, page);
  const safeSize = Math.max(1, pageSize);
  return {
    page: safePage,
    pageSize: safeSize,
    total,
    totalPages: Math.max(1, Math.ceil(total / safeSize)),
  };
}

/** Clamp a requested page size into an allowed range. */
export function clampPageSize(requested: unknown, fallback = 12, max = 60): number {
  const value = typeof requested === 'string' ? Number(requested) : Number(requested);
  if (!Number.isFinite(value) || value < 1) return fallback;
  return Math.min(Math.floor(value), max);
}

/** Parse a positive integer query parameter. */
export function parseIntParam(value: unknown, fallback: number): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.floor(parsed);
}

/** Build a shareable URL for a product. */
export function productUrl(baseUrl: string, slug: string): string {
  const base = baseUrl.replace(/\/+$/, '');
  return `${base}/product/${slug}`;
}

/** Mask an email for display: j***@example.com */
export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!domain) return email;
  const head = local.slice(0, 1);
  return `${head}${'*'.repeat(Math.max(3, local.length - 1))}@${domain}`;
}

/** Safe JSON parse that never throws. */
export function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/** Title-case words separated by dashes/underscores. */
export function humanize(value: string): string {
  return value
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Returns true when two date strings fall on the same calendar day. */
export function isSameDay(a: string | Date, b: string | Date): boolean {
  const da = typeof a === 'string' ? new Date(a) : a;
  const db = typeof b === 'string' ? new Date(b) : b;
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  );
}

/** Relative time label like `3 hours ago`. */
export function timeAgo(input: string | Date, now: Date = new Date()): string {
  const date = typeof input === 'string' ? new Date(input) : input;
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  const units: Array<[number, string]> = [
    [31536000, 'year'],
    [2592000, 'month'],
    [604800, 'week'],
    [86400, 'day'],
    [3600, 'hour'],
    [60, 'minute'],
  ];
  for (const [size, name] of units) {
    const amount = Math.floor(seconds / size);
    if (amount >= 1) return `${amount} ${name}${amount > 1 ? 's' : ''} ago`;
  }
  return 'just now';
}

/** Delay helper (used by retry logic and tests). */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Deduplicate an array while preserving order. */
export function uniq<T>(items: T[]): T[] {
  return Array.from(new Set(items));
}
