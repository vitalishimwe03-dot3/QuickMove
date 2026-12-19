import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Heart, Trash2, Mail, Phone, MapPin, Clock, MessageCircle } from 'lucide-react';
import { favoriteApi, isApiError, notificationApi } from '@qmr/api-client';
import { ProductCard } from '@/components/ProductCard';
import { EmptyState } from '@/components/EmptyState';
import { GridSkeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useSettings } from '@/lib/hooks';
import { settingValue } from '@/lib/utils';
import {
  COMPANY_CONTACT_EMAIL,
  COMPANY_CONTACT_PHONE,
  telHref,
  whatsappHref,
} from '@/lib/contact';
import { success as toastSuccess, error as toastError } from '@/stores/toastStore';
import { cn } from '@/lib/utils';

export function FavoritesPage() {
  const { t } = useTranslation();
  const [removingId, setRemovingId] = useState<string | null>(null);

  const favorites = useQuery({
    queryKey: ['favorites'],
    queryFn: () => favoriteApi.list(),
  });

  const removeMutation = useMutation({
    mutationFn: (productId: string) => favoriteApi.remove(productId),
    onMutate: (productId) => setRemovingId(productId),
    onSettled: () => setRemovingId(null),
    onSuccess: () => {
      favorites.refetch();
      toastSuccess(t('product.removed', { defaultValue: 'Removed from favorites' }));
    },
    onError: (err) =>
      toastError(t('common.error', { defaultValue: 'Something went wrong' }), isApiError(err) ? err.message : undefined),
  });

  return (
    <div className="page-container py-8">
      <h1 className="flex items-center gap-2 font-display text-3xl font-bold">
        <Heart className="h-7 w-7 fill-brand-orange text-brand-orange" />
        {t('favorites.title', { defaultValue: 'Saved listings' })}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {favorites.isLoading
          ? t('common.loading')
          : `${favorites.data?.length ?? 0} ${t('favorites.savedCount', { defaultValue: 'saved' })}`}
      </p>

      <div className="mt-8">
        {favorites.isLoading ? (
          <GridSkeleton count={6} />
        ) : favorites.isError ? (
          <EmptyState
            title={t('errors.unauthorized', { defaultValue: 'You need to sign in first' })}
            hint={t('auth.signInCta', { defaultValue: 'Sign in to see your saved listings.' })}
            actionLabel={t('nav.login')}
            actionTo="/login?next=/favorites"
          />
        ) : (favorites.data ?? []).length === 0 ? (
          <EmptyState
            title={t('favorites.empty', { defaultValue: "You haven't saved anything yet" })}
            hint={t('favorites.emptyHint', { defaultValue: 'Tap the heart on any listing to keep it here.' })}
            actionLabel={t('favorites.browse', { defaultValue: 'Browse listings' })}
          />
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {(favorites.data ?? []).map((product) => (
              <div key={product.id} className="group relative">
                <ProductCard product={product} />
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="absolute bottom-3 right-3 opacity-0 shadow transition group-hover:opacity-100 focus-visible:opacity-100"
                  disabled={removingId === product.id}
                  onClick={() => removeMutation.mutate(product.id)}
                  aria-label={`${t('product.remove', { defaultValue: 'Remove' })} — ${product.title}`}
                >
                  <Trash2 className="h-4 w-4" />
                  {t('product.remove', { defaultValue: 'Remove' })}
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function NotificationsPage() {
  const { t } = useTranslation();
  const notifications = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationApi.list(),
  });

  const markRead = useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onSuccess: () => notifications.refetch(),
  });
  const markAll = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: () => notifications.refetch(),
  });

  const items = notifications.data ?? [];
  const unread = items.filter((n) => !n.read).length;

  return (
    <div className="page-container max-w-3xl py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold">
          {t('nav.notifications', { defaultValue: 'Notifications' })}
          {unread > 0 && (
            <span className="ml-2 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-orange px-1.5 text-xs font-bold text-white">
              {unread}
            </span>
          )}
        </h1>
        {unread > 0 && (
          <Button type="button" variant="outline" size="sm" onClick={() => markAll.mutate()} disabled={markAll.isPending}>
            {t('notifications.markAllRead', { defaultValue: 'Mark all read' })}
          </Button>
        )}
      </div>

      <div className="mt-6 space-y-3">
        {notifications.isLoading ? (
          <GridSkeleton count={4} />
        ) : notifications.isError ? (
          <EmptyState
            title={t('errors.unauthorized', { defaultValue: 'You need to sign in first' })}
            actionLabel={t('nav.login')}
            actionTo="/login?next=/notifications"
          />
        ) : items.length === 0 ? (
          <EmptyState
            title={t('notifications.empty', { defaultValue: 'No notifications yet' })}
            hint={t('notifications.emptyHint', { defaultValue: "We'll let you know when something new happens." })}
            actionLabel={t('favorites.browse', { defaultValue: 'Browse listings' })}
          />
        ) : (
          items.map((item) => (
            <Card
              key={item.id}
              className={cn('transition hover:shadow-sm', !item.read && 'border-brand-orange/50 bg-brand-orange/5')}
            >
              <CardContent className="flex items-start gap-3 p-4">
                <span
                  className={cn(
                    'mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full',
                    item.read ? 'bg-muted-foreground/30' : 'bg-brand-orange',
                  )}
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{item.title}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{item.body}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(item.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  {item.link && (
                    <Button asChild variant="ghost" size="sm">
                      <Link to={item.link}>{t('common.view', { defaultValue: 'View' })}</Link>
                    </Button>
                  )}
                  {!item.read && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={markRead.isPending}
                      onClick={() => markRead.mutate(item.id)}
                    >
                      {t('notifications.markRead', { defaultValue: 'Mark read' })}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

export function ContactPage() {
  const { t } = useTranslation();
  const settings = useSettings();

  const email = COMPANY_CONTACT_EMAIL;
  const phone = COMPANY_CONTACT_PHONE;
  const whatsapp = COMPANY_CONTACT_PHONE;
  const address = settingValue<string>(settings, 'contact.address', '');
  const hours = settingValue<string>(settings, 'contact.hours', '');
  const description = settingValue<string>(settings, 'company.description', '');

  return (
    <div className="page-container py-8">
      <h1 className="font-display text-3xl font-bold">
        {t('contact.title', { defaultValue: 'Contact Quick Move Rwanda' })}
      </h1>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
        {t('contact.subtitle', { defaultValue: 'Questions about a listing, advertising or partnerships? Reach us here.' })}
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_420px]">
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            { Icon: MapPin, label: t('contact.address', { defaultValue: 'Address' }), value: address },
            { Icon: Clock, label: t('contact.hours', { defaultValue: 'Opening hours' }), value: hours },
          ]
            .filter((row) => row.value)
            .map(({ Icon, label, value }) => (
              <Card key={label}>
                <CardContent className="p-5">
                  <Icon className="h-6 w-6 text-brand-orange" />
                  <p className="mt-2 font-display font-semibold">{label}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{value}</p>
                </CardContent>
              </Card>
            ))}

          {email && (
            <Card>
              <CardContent className="p-5">
                <Mail className="h-6 w-6 text-brand-orange" />
                <p className="mt-2 font-display font-semibold">Email</p>
                <a href={`mailto:${email}`} className="mt-1 block break-all text-sm font-medium text-brand-orange hover:underline">
                  {email}
                </a>
              </CardContent>
            </Card>
          )}
          {phone && telHref(phone) && (
            <Card>
              <CardContent className="p-5">
                <Phone className="h-6 w-6 text-brand-orange" />
                <p className="mt-2 font-display font-semibold">{t('common.phone')}</p>
                <a href={telHref(phone)} className="mt-1 block text-sm font-medium text-brand-orange hover:underline">
                  {phone}
                </a>
              </CardContent>
            </Card>
          )}
          {whatsapp && whatsappHref(whatsapp) && (
            <Card>
              <CardContent className="p-5">
                <MessageCircle className="h-6 w-6 text-[#25D366]" />
                <p className="mt-2 font-display font-semibold">WhatsApp</p>
                <a
                  href={whatsappHref(whatsapp)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-2 rounded-md bg-[#25D366] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1fb85a]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Chat on WhatsApp — {whatsapp}
                </a>
              </CardContent>
            </Card>
          )}
        </div>

        <section className="rounded-xl border bg-card p-6 shadow-sm" aria-label={t('contact.sendMessage', { defaultValue: 'Send us a message' })}>
          <h2 className="font-display text-lg font-semibold">
            {t('contact.sendMessage', { defaultValue: 'Send us a message' })}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {description || t('contact.subtitle', { defaultValue: 'Questions about a listing, advertising or partnerships? Reach us here.' })}
          </p>
          <div className="mt-4">
            <ContactInquiryForm />
          </div>
        </section>
      </div>
    </div>
  );
}

function ContactInquiryForm() {
  const { t } = useTranslation();
  const [sent, setSent] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSending(true);
    try {
      const { contactApi } = await import('@qmr/api-client');
      await contactApi.send({ name: name.trim(), email: email.trim(), phone: phone.trim() || undefined, message: message.trim() });
      setSent(true);
      toastSuccess(t('contact.sent', { defaultValue: 'Message received' }));
    } catch (err) {
      setError(isApiError(err) ? err.message : t('inquiry.failed', { defaultValue: 'Could not send your inquiry' }));
    } finally {
      setSending(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-lg border border-success/40 bg-success/10 p-4 text-sm" role="status">
        <p className="font-semibold text-success">{t('contact.sent', { defaultValue: 'Message received' })}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive" role="alert">
          {error}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="ct-name" className="mb-1 block text-sm font-medium">{t('common.name')} *</label>
          <input id="ct-name" required value={name} onChange={(e) => setName(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" autoComplete="name" />
        </div>
        <div>
          <label htmlFor="ct-email" className="mb-1 block text-sm font-medium">{t('common.email')} *</label>
          <input id="ct-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" autoComplete="email" />
        </div>
      </div>
      <div>
        <label htmlFor="ct-phone" className="mb-1 block text-sm font-medium">{t('common.phone')}</label>
        <input id="ct-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring" autoComplete="tel" placeholder="+250 788 000 000" />
      </div>
      <div>
        <label htmlFor="ct-message" className="mb-1 block text-sm font-medium">{t('inquiry.messageLabel', { defaultValue: 'Your message' })} *</label>
        <textarea id="ct-message" required value={message} onChange={(e) => setMessage(e.target.value)} rows={4} className="w-full rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
      </div>
      <Button type="submit" variant="accent" disabled={sending}>
        {sending ? t('common.sending', { defaultValue: 'Sending…' }) : t('common.send')}
      </Button>
    </form>
  );
}