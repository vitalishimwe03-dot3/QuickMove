import { describe, expect, it } from 'vitest';
import {
  COMPANY_CONTACT_PHONE,
  listingWhatsappMessage,
  normalizePhone,
  telHref,
  whatsappHref,
} from '@/lib/contact';

describe('normalizePhone', () => {
  it('keeps an already-international number', () => {
    expect(normalizePhone('+250 788 123 456')).toBe('250788123456');
  });

  it('converts a leading-0 local number to +250', () => {
    expect(normalizePhone('0788 123 456')).toBe('250788123456');
  });

  it('adds 250 to a bare 9-digit number', () => {
    expect(normalizePhone('788123456')).toBe('250788123456');
  });

  it('returns empty string for null/undefined/garbage', () => {
    expect(normalizePhone(null)).toBe('');
    expect(normalizePhone(undefined)).toBe('');
    expect(normalizePhone('not a phone')).toBe('');
  });
});

describe('telHref / whatsappHref', () => {
  it('builds tel: links', () => {
    expect(telHref('0788 123 456')).toBe('tel:+250788123456');
    expect(telHref('')).toBeUndefined();
  });

  it('builds wa.me links with an encoded message', () => {
    expect(whatsappHref('+250788123456', 'Hello there!')).toBe(
      'https://wa.me/250788123456?text=Hello%20there!',
    );
    expect(whatsappHref('0788123456')).toBe('https://wa.me/250788123456');
    expect(whatsappHref(COMPANY_CONTACT_PHONE)).toBe('https://wa.me/250787808573');
    expect(whatsappHref('')).toBeUndefined();
  });

  it('composes the listing WhatsApp message', () => {
    expect(listingWhatsappMessage('Nice house', 'https://example.rw/product/x')).toContain('Nice house');
    expect(listingWhatsappMessage('Nice house')).not.toContain('undefined');
  });
});