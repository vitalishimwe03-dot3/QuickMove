import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Search,
  Home,
  Building2,
  Landmark,
  Car,
  Tv,
  Sofa,
  LayoutGrid,
  ArrowRight,
  Clock3,
  Star,
  History,
  Phone,
  Mail,
  MapPin,
  BadgeCheck,
} from 'lucide-react';
import { categoryApi, productApi, advertisementApi } from '@qmr/api-client';
import type { Category, Product } from '@qmr/shared-types';
import { formatCompactPrice } from '@qmr/shared-utils';
import { formatLocation } from '@qmr/business-logic';
import { ProductCard, productImage } from '@/components/ProductCard';
import { GridSkeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useSettings } from '@/lib/hooks';
import { useRecentStore } from '@/stores/recentStore';
import { useAuthStore } from '@/stores/authStore';
import { settingValue } from '@/lib/utils';

const CATEGORY_ICONS: Record<string, typeof Home> = {
  houses: Home,
  apartments: Building2,
  land: Landmark,
  'commercial-properties': Building2,
  vehicles: Car,
  electronics: Tv,
  furniture: Sofa,
};

const HERO_BACKGROUND_IMAGES = [
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=2200&q=85',
  'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=2200&q=85',
  'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=2200&q=85',
];

function categoryIcon(category: Category) {
  return CATEGORY_ICONS[category.slug] ?? LayoutGrid;
}

function SectionHeading({ title, hint, href }: { title: string; hint?: string; href?: string }) {
  const { t } = useTranslation();
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="font-display text-2xl font-bold">{title}</h2>
        {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      </div>
      {href && (
        <Link
          to={href}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-brand-orange transition hover:bg-brand-orange/10"
        >
          {t('common.viewAll', { defaultValue: 'View all' })}
          <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

function FeaturedAdCard({ product }: { product: Product }) {
  return (
    <Link
      to={`/product/${product.slug || product.id}`}
      className="group relative block overflow-hidden rounded-2xl shadow-sm"
    >
      <div className="aspect-[16/10] w-full overflow-hidden bg-muted">
        <img
          src={productImage(product)}
          alt={product.images?.[0]?.alt || product.title}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          loading="lazy"
        />
      </div>
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
      <Badge variant="accent" className="absolute left-4 top-4 shadow">
        <BadgeCheck className="mr-1 h-3.5 w-3.5" />
        Featured
      </Badge>
      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
        <p className="line-clamp-1 font-display text-base font-semibold">{product.title}</p>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-white/80">
          <MapPin className="h-3.5 w-3.5" /> {formatLocation(product)}
        </p>
        <p className="mt-1 font-display text-lg font-bold">{formatCompactPrice(product.price)}</p>
      </div>
    </Link>
  );
}

export function HomePage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const settings = useSettings();
  const user = useAuthStore((s) => s.user);
  const recentItems = useRecentStore((s) => s.items);
  const [search, setSearch] = useState('');
  const [heroSlide, setHeroSlide] = useState(0);
  const prefersReducedMotion = useReducedMotion();

  const lang = i18n.language?.startsWith('rw') ? 'rw' : 'en';
  const bannerTitle = settingValue<string>(settings, 'homepage.bannerTitle', '');
  const bannerSubtitle = settingValue<string>(settings, 'homepage.bannerSubtitle', '');

  const categories = useQuery({ queryKey: ['categories'], queryFn: () => categoryApi.list() });
  const ads = useQuery({
    queryKey: ['ads', 'public'],
    queryFn: () => advertisementApi.listPublic(),
  });
  const featured = useQuery({
    queryKey: ['products', 'featured'],
    queryFn: () => productApi.featured(8),
  });
  const recent = useQuery({
    queryKey: ['products', 'recent'],
    queryFn: () => productApi.recent(8),
  });

  useEffect(() => {
    if (prefersReducedMotion) return;

    const interval = window.setInterval(() => {
      setHeroSlide((current) => (current + 1) % HERO_BACKGROUND_IMAGES.length);
    }, 7000);

    return () => window.clearInterval(interval);
  }, [prefersReducedMotion]);

  const adProducts = (ads.data ?? [])
    .map((ad) => ad.product)
    .filter((p): p is Product => Boolean(p));

  const continueItems = recentItems.filter(
    (item) =>
      item.id &&
      ![...adProducts.map((p) => p.id), ...(featured.data?.items ?? []).map((p) => p.id)].includes(
        item.id,
      ),
  );

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = search.trim();
    navigate(q ? `/browse?q=${encodeURIComponent(q)}` : '/browse');
  }

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-brand text-white">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <AnimatePresence initial={false}>
            <motion.div
              key={HERO_BACKGROUND_IMAGES[heroSlide]}
              className="absolute inset-0 bg-cover bg-center"
              style={{ backgroundImage: `url("${HERO_BACKGROUND_IMAGES[heroSlide]}")` }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.5, ease: 'easeInOut' }}
            />
          </AnimatePresence>
          <div className="absolute inset-0 bg-brand/20" />
          <div className="absolute inset-0 bg-gradient-to-r from-brand/65 via-brand/35 to-brand/20" />
        </div>
        <div
          className="pointer-events-none absolute -right-24 -top-32 h-[28rem] w-[28rem] rounded-full bg-brand-orange/15 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -left-32 bottom-[-8rem] h-96 w-96 rounded-full border border-white/10"
          aria-hidden="true"
        />
        <div className="page-container relative z-10 py-14 sm:py-20 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="max-w-3xl"
          >
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1.5 text-xs font-semibold tracking-wide text-white/85">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-orange" />
              {t('home.heroEyebrow', { defaultValue: 'Local listings across Rwanda' })}
            </p>
            <h1 className="max-w-2xl font-display text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              {bannerTitle ||
                t('home.heroTitle', {
                  defaultValue: 'Find your next home, ride or deal in Rwanda',
                })}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">
              {bannerSubtitle ||
                t('home.heroSubtitle', {
                  defaultValue:
                    'Browse verified listings for houses, land, vehicles, electronics and furniture — and reach the seller in one tap.',
                })}
            </p>
          </motion.div>

          <motion.form
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.1 }}
            onSubmit={submitSearch}
            className="mt-8 flex max-w-2xl items-center gap-2 rounded-2xl border border-white/20 bg-white p-1.5 shadow-2xl shadow-black/15 sm:rounded-full"
            role="search"
          >
            <Search className="ml-3 h-5 w-5 shrink-0 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('home.searchPlaceholder', {
                defaultValue: 'Search houses, cars, land, electronics…',
              })}
              className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-400 sm:text-base"
              aria-label={t('common.search')}
            />
            <Button
              type="submit"
              variant="accent"
              className="h-11 shrink-0 rounded-xl px-5 sm:rounded-full"
            >
              {t('common.search')}
            </Button>
          </motion.form>

          <div className="mt-6 flex flex-wrap gap-2 text-sm">
            {['houses', 'vehicles', 'land', 'electronics'].map((slug) => (
              <Link
                key={slug}
                to={`/browse?category=${slug}`}
                className="rounded-full bg-white/10 px-3.5 py-1.5 font-medium backdrop-blur transition hover:bg-brand-orange"
              >
                {t(`categories.${slug}`, { defaultValue: slug })}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="page-container">
        {/* Categories */}
        <section className="mt-12" aria-labelledby="home-categories">
          <SectionHeading
            title={t('home.categories', { defaultValue: 'Browse by category' })}
            href="/categories"
          />
          {categories.isLoading ? (
            <GridSkeleton count={8} />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {(categories.data ?? []).map((category) => {
                const Icon = categoryIcon(category);
                return (
                  <Link
                    key={category.id}
                    to={`/browse?category=${category.slug}`}
                    className="group flex items-center gap-3 rounded-2xl border bg-card p-4 transition duration-200 hover:-translate-y-0.5 hover:border-brand-orange/30 hover:shadow-md sm:p-5"
                  >
                    <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand/5 text-brand transition-colors group-hover:bg-brand-orange group-hover:text-white dark:bg-white/10 dark:text-white">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-display text-sm font-semibold">
                        {lang === 'rw'
                          ? category.name
                          : t(`categories.${category.slug}`, { defaultValue: category.name })}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {(category._count?.products ?? 0).toLocaleString()}{' '}
                        {t('common.listings', { defaultValue: 'listings' })}
                      </span>
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Featured advertisements (paid slots) */}
        {adProducts.length > 0 && (
          <section className="mt-14">
            <SectionHeading
              title={t('home.featured', { defaultValue: 'Featured advertisements' })}
              hint={t('home.featuredHint', {
                defaultValue: 'Hand-picked listings promoted by their owners',
              })}
              href="/browse?featured=true"
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {adProducts.slice(0, 6).map((product) => (
                <FeaturedAdCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        )}

        {/* Featured listings */}
        <section className="mt-14">
          <SectionHeading
            title={t('home.popular', { defaultValue: 'Popular properties' })}
            href="/browse?featured=true"
          />
          {featured.isLoading ? (
            <GridSkeleton count={8} />
          ) : (featured.data?.items ?? []).length === 0 ? (
            <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
              {t('common.noResults')}
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {(featured.data?.items ?? []).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </section>

        {/* Continue browsing (recently viewed, local) */}
        {continueItems.length > 0 && (
          <section className="mt-14">
            <div className="mb-5 flex items-center gap-2">
              <History className="h-5 w-5 text-brand-orange" />
              <h2 className="font-display text-2xl font-bold">
                {t('home.continueBrowsing', { defaultValue: 'Continue browsing' })}
              </h2>
            </div>
            <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
              {continueItems.slice(0, 8).map((product) => (
                <div key={product.id} className="w-64 shrink-0 sm:w-72">
                  <ProductCard product={product} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Recently added */}
        <section className="mt-14">
          <SectionHeading
            title={t('home.recent', { defaultValue: 'Recently added' })}
            href="/browse?sort=newest"
          />
          {recent.isLoading ? (
            <GridSkeleton count={8} />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {(recent.data?.items ?? []).map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
          <div className="mt-8 text-center">
            <Button asChild variant="brand" size="lg">
              <Link to="/browse">
                {t('home.startExploring', { defaultValue: 'Start exploring' })}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </section>

        {/* Trust / contact strip (innovation: one-tap contact) */}
        <section
          className="mt-16 grid gap-4 rounded-2xl bg-brand p-6 text-white sm:grid-cols-3 sm:p-8"
          aria-label={t('home.contactInfo', { defaultValue: 'Talk to Quick Move Rwanda' })}
        >
          <div>
            <h2 className="font-display text-xl font-bold">
              {t('home.contactInfo', { defaultValue: 'Talk to Quick Move Rwanda' })}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/70">
              {settingValue<string>(settings, 'company.description', '')}
            </p>
          </div>
          <div className="space-y-2 text-sm">
            {settingValue<string>(settings, 'contact.phone', '') && (
              <p className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-brand-orange" />
                <a
                  href={`tel:${settingValue<string>(settings, 'contact.phone', '').replace(/\s/g, '')}`}
                  className="hover:underline"
                >
                  {settingValue<string>(settings, 'contact.phone', '')}
                </a>
              </p>
            )}
            {settingValue<string>(settings, 'contact.email', '') && (
              <p className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-brand-orange" />
                <a
                  href={`mailto:${settingValue<string>(settings, 'contact.email', '')}`}
                  className="hover:underline"
                >
                  {settingValue<string>(settings, 'contact.email', '')}
                </a>
              </p>
            )}
          </div>
          <div className="space-y-2 text-sm">
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-brand-orange" />
              {settingValue<string>(settings, 'contact.address', 'Kigali, Rwanda')}
            </p>
            <p className="flex items-center gap-2">
              <Clock3 className="h-4 w-4 shrink-0 text-brand-orange" />
              {settingValue<string>(settings, 'contact.hours', '')}
            </p>
            <p className="flex items-center gap-2">
              <Star className="h-4 w-4 shrink-0 text-brand-orange" />
              {(featured.data?.meta.total ?? 0) > 0
                ? `${featured.data?.meta.total ?? 0} ${t('common.listings', { defaultValue: 'listings' })} · ${recent.data?.meta.total ?? 0} ${t('home.recent', { defaultValue: 'Recently added' }).toLowerCase()}`
                : t('home.statsListings', { defaultValue: 'Active listings' })}
            </p>
            {!user && (
              <Button asChild variant="accent" size="sm" className="mt-1">
                <Link to="/register">{t('nav.register')}</Link>
              </Button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
