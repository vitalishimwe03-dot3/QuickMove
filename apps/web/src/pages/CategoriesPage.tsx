import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, LayoutGrid } from 'lucide-react';
import { categoryApi } from '@qmr/api-client';
import { GridSkeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/EmptyState';

export function CategoriesPage() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('rw') ? 'rw' : 'en';

  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoryApi.list(),
  });

  return (
    <div className="page-container py-8">
      <h1 className="font-display text-3xl font-bold">
        {t('nav.categories', { defaultValue: 'Categories' })}
      </h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {t('home.categories', { defaultValue: 'Browse by category' })}
      </p>

      {categories.isLoading ? (
        <div className="mt-8">
          <GridSkeleton count={8} />
        </div>
      ) : categories.isError || (categories.data ?? []).length === 0 ? (
        <div className="mt-8">
          <EmptyState />
        </div>
      ) : (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {(categories.data ?? []).map((category) => (
            <article
              key={category.id}
              className="overflow-hidden rounded-xl border bg-card shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <Link to={`/browse?category=${category.slug}`} className="block">
                <div className="flex h-36 items-center justify-center bg-brand/5 text-brand dark:text-white">
                  {category.image ? (
                    <img src={category.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <LayoutGrid className="h-12 w-12 opacity-40" />
                  )}
                </div>
              </Link>
              <div className="p-5">
                <h2 className="font-display text-lg font-semibold">
                  <Link to={`/browse?category=${category.slug}`} className="hover:text-brand-soft">
                    {lang === 'rw' ? category.name : t(`categories.${category.slug}`, { defaultValue: category.name })}
                  </Link>
                </h2>
                {category.description && (
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{category.description}</p>
                )}
                <p className="mt-2 text-xs font-medium text-muted-foreground">
                  {(category._count?.products ?? 0).toLocaleString()} {t('common.listings', { defaultValue: 'listings' })}
                </p>
                <Link
                  to={`/browse?category=${category.slug}`}
                  className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-orange hover:underline"
                >
                  {t('common.viewAll', { defaultValue: 'View all' })}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}