import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendInquiryNotification } from './mailer';

vi.mock('../config/env', () => ({
  env: {
    RESEND_API_KEY: '',
    SMTP_HOST: '',
    SMTP_PORT: 587,
    SMTP_USER: '',
    SMTP_PASS: '',
    SMTP_FROM: '',
    ADMIN_NOTIFICATION_EMAIL: '',
  },
}));

const inquiry = {
  inquiryId: 'inquiry-123',
  customerName: 'Aline Example',
  customerEmail: 'aline@example.com',
  customerPhone: '+250788123456',
  message: 'I would like to view this property.',
  productTitle: 'Kigali family home',
  productPrice: 125000000,
  productUrl: 'https://quickmoverwanda.rw/product/kigali-family-home',
};

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('sendInquiryNotification', () => {
  it('submits inquiry details to the configured Formspree endpoint', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await sendInquiryNotification(inquiry);

    expect(fetchMock).toHaveBeenCalledWith(
      'https://formspree.io/f/meakljke',
      expect.objectContaining({
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
      }),
    );
    const requestBody = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(requestBody).toMatchObject({
      inquiry_id: 'inquiry-123',
      name: 'Aline Example',
      email: 'aline@example.com',
      phone: '+250788123456',
      product: 'Kigali family home',
    });
    expect(requestBody.message).toContain('I would like to view this property.');
    expect(requestBody.message).toContain('https://quickmoverwanda.rw/product/kigali-family-home');
  });

  it('surfaces Formspree rejection so the inquiry can be retried', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('Invalid form submission', { status: 422 })),
    );
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    await expect(sendInquiryNotification(inquiry)).rejects.toThrow(
      'Formspree API error 422: Invalid form submission',
    );
  });
});
