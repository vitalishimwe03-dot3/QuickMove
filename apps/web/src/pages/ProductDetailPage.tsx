import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MapPin,
  Eye,
  CalendarDays,
  Heart,
  Share2,
  Phone,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
  BadgeCheck,
  Check,
} from 'lucide-react';
import { favoriteApi, isApiError, productApi } from '@qmr/api-client';
import { formatPrice } from '@qmr/shared-utils';
import { formatLocation, decorateAttributes } from '@qmr/business-logic';
import type { Product } from '@qmr/shared-types';
import { ProductCard, productImage } from '@/components/ProductCard';
import { InquiryForm } from '@/components/InquiryForm';
import { EmptyState } from '@/components/EmptyState';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useSettings } from '@/lib/hooks';
import { useAuthStore } from '@/stores/authStore';
import { useRecentStore } from '@/stores/recentStore';
import { success as toastSuccess, error as toastError } from '@/stores/toastStore';
import { absoluteUrl, copyToClipboard, settingValue, cn } from '@/lib/utils';
import { telHref, whatsappHref, listingWhatsappMessage } from '@/lib/contact';

function Gallery({ product }: { product: Product }) {
  const images = useMemo(() => {
    const sorted = (product.images ?? []).slice().sort((a, b) => a.sortOrder - b.sortOrder);
    return sorted.length > 0 ? sorted : [{ id: 'placeholder', url: productImage(product), publicId: null, alt: product.title, sortOrder: 0 }];
  }, [product]);
  const [index, setIndex] = useState(0);
  const current = images[Math.min(index, images.length - 1)];

  return (
    <div>
      <div className="relative overflow-hidden rounded-2xl bg-muted" role="region" aria-label={product.title}>
        <AnimatePresence mode="wait">
          <motion.img
            key={current.url}
            src={current.url}
            alt={current.alt || product.title}
            initial={{ opacity: 0.4 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0.4 }}
            transition={{ duration: 0.2 }}
            className="aspect-[4/3] w-full object-cover sm:aspect-[16/10]"
          />
        </AnimatePresence>
        {images.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => setIndex((i) => (i - 1 + images.length) % images.length)}
              className="absolute left-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/70"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => setIndex((i) => (i + 1) % images.length)}
              className="absolute right-3 top-1/2 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur transition hover:bg-black/70"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <span className="absolute bottom-3 right-3 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white">
              {index + 1} / {images.length}
            </span>
          </>
        )}
      </div>
      {images.length > 1 && (
        <div className="no-scrollbar mt-3 flex gap-3 overflow-x-auto pb-1">
          {images.map((image, i) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Photo ${i + 1}`}
              aria-current={i === index}
              className={cn(
                'relative h-20 w-28 shrink-0 overflow-hidden rounded-lg border-2 transition',
                i === index ? 'border-brand-orange' : 'border-transparent opacity-70 hover:opacity-100',
              )}
            >
              <img src={image.url} alt="" className="h-full w-full object-cover" loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductDetailPage() {
  const { t } = useTranslation();
  const { slug } = useParams<{ slug: string }>();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const pushRecent = useRecentStore((s) => s.push);
  const settings = useSettings();
  const [copied, setCopied] = useState(false);

  const productQuery = useQuery({
    queryKey: ['products', 'detail', slug],
    queryFn: () => productApi.bySlug(slug ?? ''),
    enabled: Boolean(slug),
  });

  const product = productQuery.data;

  // Innovation: record the view once per product + remember it locally
  // for the home-page "Continue browsing" rail.
  useEffect(() => {
    if (!product) return;
    productApi.visit(product.id).catch(() => undefined);
    pushRecent(product);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  const relatedQuery = useQuery({
    queryKey: ['products', 'related', slug],
    queryFn: () => productApi.related(slug ?? '', 4),
    enabled: Boolean(slug),
  });

  const isFav = Boolean(product?.isInFavorite);
  const toggleFavorite = useMutation({
    mutationFn: async () => {
      if (!product) throw new Error('No product');
      return isFav ? favoriteApi.remove(product.id) : favoriteApi.add(product.id);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products', 'detail', slug] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
      queryClient.invalidateQueries({ queryKey: ['products', 'related', slug] });
      if (!isFav) toastSuccess(t('product.saved'));
    },
    onError: (err) =>
      toastError(t('common.error', { defaultValue: 'Something went wrong' }), isApiError(err) ? err.message : undefined),
  });

  const attributeRows = useMemo(() => {
    if (!product?.category?.attributeDefs?.length) return [];
    return decorateAttributes(product.category.attributeDefs, product.attributes ?? []).filter(
      (row) => row.value !== '' && row.value !== undefined,
    );
  }, [product]);

  if (productQuery.isLoading) {
    return (
      <div className="page-container py-8">
        <Skeleton className="h-8 w-1/3" />
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
          <div>
            <Skeleton className="aspect-[16/10] w-full rounded-2xl" />
            <Skeleton className="mt-4 h-24 w-full rounded-xl" />
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (productQuery.isError || !product) {
    return (
      <div className="page-container py-8">
        <EmptyState
          title={t('product.notFound', { defaultValue: 'This listing is no longer available' })}
          hint={t('product.notFoundHint', { defaultValue: 'It may have been sold, rented or removed.' })}
        />
      </div>
    );
  }

  const canonical = absoluteUrl(`/product/${product.slug || product.id}`);
  const whatsappNumber = product.contactPhone || settingValue<string>(settings, 'contact.whatsapp', '');
  const whatsappLink = whatsappHref(whatsappNumber, listingWhatsappMessage(product.title, canonical));
  const phoneLink = telHref(
    product.contactPhone || settingValue<string>(settings, 'contact.phone', ''),
  );

  async function share() {
    const shareData = { title: product!.title, text: product!.title, url: canonical };
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        /* Other share failures fall through to copy */
      }
    }
    const ok = await copyToClipboard(canonical);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
      toastSuccess(t('common.copied', { defaultValue: 'Link copied' }));
    } else {
      toastError(t('common.error', { defaultValue: 'Could not copy the link' }));
    }
  }

  return (
    <div className="page-container py-8">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
        <Link to="/" className="hover:text-foreground">{t('nav.home')}</Link>
        <span aria-hidden="true">/</span>
        <Link to="/browse" className="hover:text-foreground">{t('nav.browse')}</Link>
        {product.category && (
          <>
            <span aria-hidden="true">/</span>
            <Link to={`/browse?category=${product.category.slug}`} className="hover:text-foreground">
              {product.category.name}
            </Link>
          </>
        )}
        <span aria-hidden="true">/</span>
        <span className="max-w-[240px] truncate font-medium text-foreground" aria-current="page">
          {product.title}
        </span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0">
          <Gallery product={product} />

          <div className="mt-6">
            <div className="flex flex-wrap items-center gap-2">
              {product.featured && (
                <Badge variant="accent">
                  <BadgeCheck className="mr-1 h-3.5 w-3.5" />
                  {t('product.featured', { defaultValue: 'Featured' })}
                </Badge>
              )}
              {product.category && <Badge variant="secondary">{product.category.name}</Badge>}
            </div>
            <h1 className="mt-2 font-display text-3xl font-bold leading-tight">{product.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-4 w-4" /> {formatLocation(product)}
              </span>
              <span className="inline-flex items-center gap-1">
                <Eye className="h-4 w-4" /> {product.views ?? 0} {t('product.views')}
              </span>
              <span className="inline-flex items-center gap-1">
                <CalendarDays className="h-4 w-4" />
                {t('product.posted')} {new Date(product.createdAt).toLocaleDateString()}
              </span>
            </div>

            <p className="mt-3 font-display text-2xl font-bold text-brand dark:text-white">
              {formatPrice(product.price, product.currency)}
            </p>

            <div className="mt-5 flex flex-wrap gap-2">
              {user && (
                <Button
                  type="button"
                  variant={isFav ? 'accent' : 'outline'}
                  onClick={() => toggleFavorite.mutate()}
                  disabled={toggleFavorite.isPending}
                  aria-pressed={isFav}
                >
                  <Heart className={cn('h-4 w-4', isFav && 'fill-current')} />
                  {isFav ? t('product.saved') : t('product.save')}
                </Button>
              )}
              <Button type="button" variant="outline" onClick={share}>
                {copied ? <Check className="h-4 w-4 text-success" /> : <Share2 className="h-4 w-4" />}
                {t('common.share')}
              </Button>
              {phoneLink && (
                <Button asChild variant="outline">
                  <a href={phoneLink}>
                    <Phone className="h-4 w-4" />
                    {t('common.call')}
                  </a>
                </Button>
              )}
              {whatsappLink && (
                <Button asChild>
                  <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="bg-[#25D366] text-white hover:bg-[#1da851]">
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp
                  </a>
                </Button>
              )}
            </div>
          </div>

          <section className="mt-8 rounded-xl border bg-card p-6" aria-labelledby="desc-heading">
            <h2 id="desc-heading" className="font-display text-xl font-semibold">
              {t('product.description', { defaultValue: 'About this listing' })}
            </h2>
            <div className="mt-3 whitespace-pre-line text-sm leading-relaxed text-foreground/90">
              {product.description}
            </div>
          </section>

          {attributeRows.length > 0 && (
            <section className="mt-6 rounded-xl border bg-card p-6" aria-labelledby="specs-heading">
              <h2 id="specs-heading" className="font-display text-xl font-semibold">
                {t('product.specifications', { defaultValue: 'Specifications' })}
              </h2>
              <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {attributeRows.map((row) => (
                  <div key={row.key} className="flex items-baseline justify-between gap-4 border-b pb-2">
                    <dt className="text-sm text-muted-foreground">{row.label}</dt>
                    <dd className="text-right text-sm font-medium">
                      {row.value}
                      {row.unit ? <span className="text-muted-foreground"> {row.unit}</span> : null}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <section className="mt-6 rounded-xl border bg-card p-6 lg:hidden" aria-label={t('inquiry.title')}>
            <h2 className="mb-1 font-display text-lg font-semibold">
              {t('inquiry.title', { defaultValue: "I'm interested" })}
            </h2>
            <p className="mb-4 text-sm text-muted-foreground">
              {t('inquiry.subtitle', { defaultValue: 'Send your details and Quick Move Rwanda will get back to you.' })}
            </p>
            <InquiryForm product={product} />
          </section>
        </div>

        {/* Sticky contact sidebar (desktop) */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-4">
            <section className="rounded-xl border bg-card p-6 shadow-sm" aria-label={t('inquiry.title')}>
              <h2 className="font-display text-lg font-semibold">
                {t('inquiry.title', { defaultValue: "I'm interested" })}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t('inquiry.subtitle', { defaultValue: 'Send your details and Quick Move Rwanda will get back to you.' })}
              </p>
              <div className="mt-4">
                <InquiryForm product={product} compact />
              </div>
            </section>

            {(product.contactName || product.contactPhone || product.contactEmail) && (
              <section className="rounded-xl border bg-card p-6" aria-label={t('product.contact', { defaultValue: 'Contact details' })}>
                <h3 className="font-display text-base font-semibold">
                  {t('product.contact', { defaultValue: 'Contact details' })}
                </h3>
                <dl className="mt-3 space-y-2 text-sm">
                  {product.contactName && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{t('product.listedBy', { defaultValue: 'Listed by' })}</dt>
                      <dd className="font-medium">{product.contactName}</dd>
                    </div>
                  )}
                  {product.contactPhone && phoneLink && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{t('common.phone')}</dt>
                      <dd>
                        <a href={phoneLink} className="font-medium text-brand-orange hover:underline">{product.contactPhone}</a>
                      </dd>
                    </div>
                  )}
                  {product.contactEmail && (
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{t('common.email')}</dt>
                      <dd>
                        <a href={`mailto:${product.contactEmail}`} className="break-all font-medium text-brand-orange hover:underline">
                          {product.contactEmail}
                        </a>
                      </dd>
                    </div>
                  )}
                </dl>
              </section>
            )}
          </div>
        </aside>
      </div>

      {/* Similar listings */}
      {(relatedQuery.data ?? []).length > 0 && (
        <section className="mt-14" aria-labelledby="related-heading">
          <h2 id="related-heading" className="mb-5 font-display text-2xl font-bold">
            {t('product.related', { defaultValue: 'Similar listings' })}
          </h2>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(relatedQuery.data ?? []).map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}