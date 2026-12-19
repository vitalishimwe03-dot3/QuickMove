/**
 * Phone / messaging deep-link helpers.
 *
 * Rwanda uses +250 country code; local numbers are often written as
 * 0788… or 788… Normalise every shape to international digits so that
 * `tel:` and `https://wa.me/…` links work from any input format.
 */

export const COMPANY_CONTACT_EMAIL = 'quickmoveinhomesrwanda@gmail.com';
export const COMPANY_CONTACT_PHONE = '0787808573';

/** Strip everything except digits and a leading +. */
export function normalizePhone(raw: string | null | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('250')) return digits;
  if (digits.startsWith('0')) return `250${digits.slice(1)}`;
  if (digits.length === 9) return `250${digits}`;
  return digits;
}

/** `tel:+250788…` href, or undefined when there is no usable number. */
export function telHref(raw: string | null | undefined): string | undefined {
  const digits = normalizePhone(raw);
  return digits ? `tel:+${digits}` : undefined;
}

/** WhatsApp click-to-chat href with an optional pre-filled message. */
export function whatsappHref(
  raw: string | null | undefined,
  message?: string,
): string | undefined {
  const digits = normalizePhone(raw);
  if (!digits) return undefined;
  const text = message?.trim();
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}

/** Default "I'm interested in …" WhatsApp message for a listing. */
export function listingWhatsappMessage(title: string, url?: string): string {
  const base = `Hello, I'm interested in "${title}" listed on Quick Move Rwanda.`;
  return url ? `${base} ${url}` : base;
}