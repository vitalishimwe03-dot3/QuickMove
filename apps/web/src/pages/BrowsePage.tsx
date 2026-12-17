import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { SlidersHorizontal, Search, X, ChevronLeft, ChevronRight, Bookmark } from 'lucide-react';
import { categoryApi, locationApi, productApi } from '@qmr/api-client';
import type { ProductQuery, SortOption } from '@qmr/shared-types';
import { ProductCard } from '@/components/ProductCard';
import { EmptyState } from '@/components/EmptyState';
import { GridSkeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useDebouncedValue } from '@/lib/hooks';
import { cn } from '@/lib/utils';

const SORTS: Array<{ value: SortOption; labelKey: string; fallback: string }> = [
  { value: 'newest', labelKey: 'browse.sortNewest', fallback: 'Newest first' },
  { value: 'oldest', labelKey: 'browse.sortOldest', fallback: 'Oldest first' },
  { value: 'price_asc', labelKey: 'browse.sortPriceAsc', fallback: 'Price: low to high' },
  { value: 'price_desc', labelKey: 'browse.sortPriceDesc', fallback: 'Price: high to low' },
  { value: 'popular', labelKey: 'browse.sortPopular', fallback: 'Most viewed' },
];

/** Innovation: persist the visitor's browse filters locally so a refresh or return visit restores them. */
const FILTER_STORAGE_KEY = 'qmr_browse_filters';

function loadStoredFilters(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(FILTER_STORAGE_KEY) ?? '{}') as Record<string, string>;
  } catch {
    return {};
  }
}

export function BrowsePage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const stored = useMemo(loadStoredFilters, []);
  const initial = (key: string) =>
    searchParams.get(key) ?? (stored[key] && searchParams.get(key) === null ? stored[key] : '');

  const [qInput, setQInput] = useState(() => initial('q'));
  const q = useDebouncedValue(qInput, 350);
  const [categorySlug, setCategorySlug] = useState(() => initial('category'));
  const [province, setProvince] = useState(() => initial('province'));
  const [district, setDistrict] = useState(() => initial('district'));
  const [minPrice, setMinPrice] = useState(() => initial('minPrice'));
  const [maxPrice, setMaxPrice] = useState(() => initial('maxPrice'));
  const [sort, setSort] = useState<SortOption>(
    () => ((initial('sort') as SortOption) || 'newest'),
  );
  const [featuredOnly, setFeaturedOnly] = useState(() => initial('featured') === 'true');
  const [page, setPage] = useState(1);

  useEffect(() => {
    syncUrl({
      q,
      category: categorySlug,
      province,
      district,
      minPrice,
      maxPrice,
      sort: sort !== 'newest' ? sort : '',
      featured: featuredOnly ? 'true' : '',
    });
  }, [q, categorySlug, province, district, minPrice, maxPrice, sort, featuredOnly]);

  // Keep URL + localStorage in sync (deep-linkable, shareable results).
  function syncUrl(next: Record<string, string>) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v) params.set(k, v);
    setSearchParams(params, { replace: true });
    try {
      localStorage.setItem(FILTER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* private mode */
    }
  }

  function applyFilters(patch: Partial<Record<string, string>>) {
    const next = {
      q,
      category: categorySlug,
      province,
      district,
      minPrice,
      maxPrice,
      sort: sort !== 'newest' ? sort : '',
      featured: featuredOnly ? 'true' : '',
      ...patch,
    };
    syncUrl(next);
    setPage(1);
  }

  const categories = useQuery({ queryKey: ['categories'], queryFn: () => categoryApi.list() });
  const locations = useQuery({ queryKey: ['locations'], queryFn: () => locationApi.list() });

  const provinces = useMemo(
    () => (locations.data ?? []).filter((l) => l.type === 'PROVINCE'),
    [locations.data],
  );
  const provinceRow = useMemo(
    () => (locations.data ?? []).find((l) => l.type === 'PROVINCE' && l.name === province),
    [locations.data, province],
  );
  const districts = useMemo(
    () =>
      (locations.data ?? []).filter(
        (l) => l.type === 'DISTRICT' && (!provinceRow || l.parentId === provinceRow.id),
      ),
    [locations.data, provinceRow],
  );

  const filterQuery: ProductQuery = {
    page,
    pageSize: 12,
    q: q || undefined,
    category: categorySlug || undefined,
    province: province || undefined,
    district: district || undefined,
    minPrice: minPrice ? Number(minPrice) : undefined,
    maxPrice: maxPrice ? Number(maxPrice) : undefined,
    sort,
    featured: featuredOnly || undefined,
  };

  const products = useQuery({
    queryKey: ['products', 'browse', filterQuery],
    queryFn: () => productApi.list(filterQuery),
    placeholderData: (prev) => prev,
  });

  const items = products.data?.items ?? [];
  const meta = products.data?.meta;
  const activeCount = [
    q,
    categorySlug,
    province,
    district,
    minPrice,
    maxPrice,
    featuredOnly ? '1' : '',
  ].filter(Boolean).length;

  function clearFilters() {
    setQInput('');
    setCategorySlug('');
    setProvince('');
    setDistrict('');
    setMinPrice('');
    setMaxPrice('');
    setFeaturedOnly(false);
    setSort('newest');
    syncUrl({});
    setPage(1);
  }

  const filterPanel = (
    <div className="space-y-5 rounded-xl border bg-card p-5">
      <div className="space-y-1.5">
        <Label htmlFor="f-q">{t('common.search')}</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="f-q"
            value={qInput}
            onChange={(e) => {
              setQInput(e.target.value);
              setPage(1);
            }}
            placeholder={t('home.searchPlaceholder', { defaultValue: 'Search listings…' })}
            className="pl-9"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>{t('browse.category', { defaultValue: 'Category' })}</Label>
        <Select
          value={categorySlug || 'all'}
          onValueChange={(v) => {
            setCategorySlug(v === 'all' ? '' : v);
            applyFilters({ category: v === 'all' ? '' : v });
          }}
        >
          <SelectTrigger aria-label={t('browse.category', { defaultValue: 'Category' })}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('common.all')}</SelectItem>
            {(categories.data ?? []).map((c) => (
              <SelectItem key={c.id} value={c.slug}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>{t('browse.province', { defaultValue: 'Province' })}</Label>
          <Select
            value={province || 'all'}
            onValueChange={(v) => {
              const next = v === 'all' ? '' : v;
              setProvince(next);
              setDistrict('');
              applyFilters({ province: next, district: '' });
            }}
          >
            <SelectTrigger aria-label={t('browse.province', { defaultValue: 'Province' })}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('common.all')}</SelectItem>
              {provinces.map((p) => (
                <SelectItem key={p.id} value={p.name}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label>{t('browse.district', { defaultValue: 'District' })}</Label>
          <Select
            value={district || 'all'}
            onValueChange={(v) => {
              const next = v === 'all' ? '' : v;
              setDistrict(next);
              applyFilters({ district: next });
            }}
          >
            <SelectTrigger aria-label={t('browse.district', { defaultValue: 'District' })}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('common.all')}</SelectItem>
              {districts.map((d) => (
                <SelectItem key={d.id} value={d.name}>
                  {d.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>{t('browse.priceRange', { defaultValue: 'Price range' })} (RWF)</Label>
        <div className="grid grid-cols-2 gap-3">
          <Input
            type="number"
            min={0}
            inputMode="numeric"
            placeholder={t('browse.minPrice', { defaultValue: 'Min' })}
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            onBlur={() => applyFilters({ minPrice })}
            aria-label={t('browse.minPrice', { defaultValue: 'Min price' })}
          />
          <Input
            type="number"
            min={0}
            inputMode="numeric"
            placeholder={t('browse.maxPrice', { defaultValue: 'Max' })}
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            onBlur={() => applyFilters({ maxPrice })}
            aria-label={t('browse.maxPrice', { defaultValue: 'Max price' })}
          />
        </div>
      </div>

      <div className="flex items-center justify-between">
        <Label htmlFor="f-featured" className="cursor-pointer">
          {t('home.featured', { defaultValue: 'Featured only' })}
        </Label>
        <Switch
          id="f-featured"
          checked={featuredOnly}
          onCheckedChange={(checked) => {
            setFeaturedOnly(checked);
            applyFilters({ featured: checked ? 'true' : '' });
          }}
        />
      </div>

      {activeCount > 0 && (
        <Button type="button" variant="outline" className="w-full" onClick={clearFilters}>
          <X className="h-4 w-4" />
          {t('browse.clearFilters', { defaultValue: 'Clear all filters' })} ({activeCount})
        </Button>
      )}

      <p className="flex items-start gap-2 rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
        <Bookmark className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        {t('browse.filtersSaved', { defaultValue: 'Your filters are saved on this device and in the link — share a search by copying the URL.' })}
      </p>
    </div>
  );

  return (
    <div className="page-container py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">
            {t('browse.title', { defaultValue: 'Browse listings' })}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
            {products.isLoading
              ? t('common.loading')
              : t('browse.results', { count: meta?.total ?? 0, defaultValue: '{{count}} results' })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" className="lg:hidden" onClick={() => setFiltersOpen((v) => !v)} aria-expanded={filtersOpen}>
            <SlidersHorizontal className="h-4 w-4" />
            {t('browse.filters', { defaultValue: 'Filters' })}
            {activeCount > 0 && (
              <span className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-orange px-1 text-[11px] font-bold text-white">
                {activeCount}
              </span>
            )}
          </Button>
          <div className="w-48">
            <Select
              value={sort}
              onValueChange={(v) => {
                setSort(v as SortOption);
                applyFilters({ sort: v === 'newest' ? '' : v });
                setPage(1);
              }}
            >
              <SelectTrigger aria-label={t('browse.sortBy', { defaultValue: 'Sort by' })}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SORTS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {t(s.labelKey, { defaultValue: s.fallback })}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <aside className={cn('lg:block', filtersOpen ? 'block' : 'hidden')} aria-label={t('browse.filters', { defaultValue: 'Filters' })}>
          {filterPanel}
        </aside>

        <section>
          {products.isLoading ? (
            <GridSkeleton count={9} />
          ) : products.isError ? (
            <EmptyState
              title={t('errors.networkError', { defaultValue: 'Unable to reach the server' })}
              hint={t('common.retryHint', { defaultValue: 'Check your connection and try again.' })}
            />
          ) : items.length === 0 ? (
            <EmptyState />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {meta && meta.totalPages > 1 && (
                <nav className="mt-8 flex items-center justify-center gap-3" aria-label="Pagination">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    {t('common.previous')}
                  </Button>
                  <span className="text-sm text-muted-foreground">
                    {t('common.page')} {meta.page} {t('common.of')} {meta.totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={page >= meta.totalPages}
                    onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                  >
                    {t('common.next')}
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </nav>
              )}

              <p className="mt-6 text-center text-sm text-muted-foreground">
                {t('browse.cta', { defaultValue: "Can't find what you need?" })}{' '}
                <Link to="/contact" className="font-semibold text-brand-orange hover:underline">
                  {t('nav.contact')}
                </Link>
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}