import { useState } from 'react';
import type { Product as ProductType } from '@qmr/shared-types';
import { inquiryApi, isApiError } from '@qmr/api-client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { success as toastSuccess, error as toastError } from '@/stores/toastStore';
import { useAuthStore } from '@/stores/authStore';
import { useSettings } from '@/lib/hooks';
import { whatsappHref, normalizePhone } from '@/lib/contact';
import { settingValue } from '@/lib/utils';
import { MessageCircle, Phone, Send } from 'lucide-react';

const schema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  email: z.string().trim().email('Enter a valid email').max(254),
  phone: z.string().trim().min(9, 'Enter a valid phone number').max(20),
  message: z.string().trim().max(2000).optional(),
});

type FormValues = z.infer<typeof schema>;

interface InquiryFormProps {
  product?: ProductType;
  /** Compact = only the message field + submit (detail-page sidebar). */
  compact?: boolean;
  onSuccess?: () => void;
}

/**
 * "I'm interested" lead form. Persists an Inquiry via the public API and,
 * when a WhatsApp number is known (settings or the listing contact),
 * offers a one-tap WhatsApp handoff with the message pre-filled.
 */
export function InquiryForm({ product, compact = false, onSuccess }: InquiryFormProps) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const settings = useSettings();
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: user?.name ?? '',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      message: '',
    },
  });

  const companyWhatsapp = settingValue<string>(settings, 'contact.whatsapp', '');
  const whatsappNumber = product?.contactPhone || companyWhatsapp;
  const whatsappLink = whatsappNumber
    ? whatsappHref(whatsappNumber, product ? `Hello, I'm interested in "${product.title}" on Quick Move Rwanda.` : undefined)
    : undefined;

  async function onSubmit(values: FormValues) {
    setSending(true);
    try {
      await inquiryApi.create({
        productId: product?.id,
        name: values.name,
        email: values.email,
        phone: values.phone,
        message: values.message?.trim() || undefined,
      });
      setSent(true);
      toastSuccess(
        t('inquiry.success', { defaultValue: 'Inquiry sent' }),
        t('inquiry.successHint', { defaultValue: "We've received your message and will contact you shortly." }),
      );
      reset({ name: values.name, email: values.email, phone: values.phone, message: '' });
      onSuccess?.();
    } catch (err) {
      toastError(
        t('inquiry.failed', { defaultValue: 'Could not send your inquiry' }),
        isApiError(err) ? err.message : undefined,
      );
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-lg border border-success/40 bg-success/10 p-4 text-sm" role="status">
        <p className="font-semibold text-success">
          {t('inquiry.success', { defaultValue: 'Inquiry sent' })}
        </p>
        <p className="mt-1 text-muted-foreground">
          {t('inquiry.successHint', { defaultValue: "We've received your message and will contact you shortly." })}
        </p>
        {whatsappLink && (
          <a
            href={whatsappLink}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex items-center gap-2 rounded-md bg-[#25D366] px-3 py-2 text-sm font-medium text-white hover:bg-[#1da851]"
          >
            <MessageCircle className="h-4 w-4" />
            {t('inquiry.whatsappToo', { defaultValue: 'Or continue on WhatsApp' })}
          </a>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
      {!compact && (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="inq-name">{t('common.name', { defaultValue: 'Full name' })}</Label>
            <Input id="inq-name" autoComplete="name" {...register('name')} aria-invalid={!!errors.name} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="inq-email">{t('common.email', { defaultValue: 'Email address' })}</Label>
              <Input id="inq-email" type="email" autoComplete="email" {...register('email')} aria-invalid={!!errors.email} />
              {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="inq-phone">{t('common.phone', { defaultValue: 'Phone number' })}</Label>
              <Input id="inq-phone" type="tel" autoComplete="tel" placeholder="+250 788 000 000" {...register('phone')} aria-invalid={!!errors.phone} />
              {errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
            </div>
          </div>
        </>
      )}

      {compact && (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="inq-name-c">{t('common.name', { defaultValue: 'Full name' })} *</Label>
            <Input id="inq-name-c" autoComplete="name" {...register('name')} aria-invalid={!!errors.name} />
            {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inq-email-c">{t('common.email', { defaultValue: 'Email' })} *</Label>
            <Input id="inq-email-c" type="email" autoComplete="email" {...register('email')} aria-invalid={!!errors.email} />
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inq-phone-c">{t('common.phone', { defaultValue: 'Phone' })} *</Label>
            <Input id="inq-phone-c" type="tel" autoComplete="tel" {...register('phone')} aria-invalid={!!errors.phone} />
            {errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="inq-message">{t('inquiry.messageLabel', { defaultValue: 'Your message' })}</Label>
        <Textarea
          id="inq-message"
          placeholder={t('inquiry.messagePlaceholder', { defaultValue: "Tell the seller what you'd like to know…" })}
          {...register('message')}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" variant="accent" disabled={sending}>
          <Send className="h-4 w-4" />
          {sending ? t('common.sending', { defaultValue: 'Sending…' }) : t('inquiry.submit', { defaultValue: 'Send inquiry' })}
        </Button>
        {whatsappLink && (
          <Button asChild variant="outline">
            <a href={whatsappLink} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-4 w-4 text-[#25D366]" />
              WhatsApp
            </a>
          </Button>
        )}
        {product?.contactPhone && normalizePhone(product.contactPhone) && (
          <Button asChild variant="ghost">
            <a href={`tel:+${normalizePhone(product.contactPhone)}`}>
              <Phone className="h-4 w-4" />
              {t('common.call', { defaultValue: 'Call' })}
            </a>
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {t('inquiry.privacy', { defaultValue: 'Your details are only shared with the advertiser.' })}
      </p>
    </form>
  );
}
