import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MapPin, Heart, Eye, BadgeCheck } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Product } from '@qmr/shared-types';
import { formatPrice, formatCompactPrice } from '@qmr/shared-utils';
import { formatLocation } from '@qmr/business-logic';
import { favoriteApi } from '@qmr/api-client';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/stores/authStore';
import { success as toastSuccess, error as toastError } from '@/stores/toastStore';
import { cn } from '@/lib/utils';

interface ProductCardProps {
  product: Product;
  className?: string;
}

/** First usable image URL, falling back to a deterministic branded placeholder. */
export function productImage(product: Product): string {
  const image = product.images?.slice().sort((a, b) => a.sortOrder - b.sortOrder)[0];
  return image?.url || `/api/placeholder/${product.slug || product.id}.svg`;
}

export function ProductCard({ product, className }: ProductCardProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const isFav = Boolean(product.isInFavorite);

  const toggleFavorite = useMutation({
    mutationFn: async () => (isFav ? favoriteApi.remove(product.id) : favoriteApi.add(product.id)),
    onMutate: async () => {
      await queryClient.cancelQueries();
      const previousFavorites = queryClient.getQueriesData<Product[]>({ queryKey: ['favorites'] });
      if (isFav) {
        queryClient.setQueriesData<Product[]>({ queryKey: ['favorites'] }, (old) =>
          old ? old.filter((p) => p.id !== product.id) : old,
        );
      }
      return { previousFavorites };
    },
    onError: (_err, _vars, context) => {
      if (context?.previousFavorites) {
        for (const [key, value] of context.previousFavorites) queryClient.setQueryData(key, value);
      }
      toastError(t('common.error', { defaultValue: 'Could not update favorites' }));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['favorites'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      if (!isFav)
        toastSuccess(
          t('product.saved'),
          t('favorites.savedHint', { defaultValue: 'Saved to your favorites.' }),
        );
    },
  });

  const href = `/product/${product.slug || product.id}`;

  return (
    <article
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-brand-orange/30 hover:shadow-lg',
        className,
      )}
    >
      <Link to={href} className="block" aria-label={product.title}>
        <div className="relative aspect-[4/3] overflow-hidden bg-muted">
          <img
            src={productImage(product)}
            alt={product.images?.[0]?.alt || product.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
          />
          {product.featured && (
            <Badge variant="accent" className="absolute left-3 top-3 shadow-sm">
              <BadgeCheck className="mr-1 h-3.5 w-3.5" />
              {t('product.featured', { defaultValue: 'Featured' })}
            </Badge>
          )}
          <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
            <Eye className="h-3.5 w-3.5" />
            {product.views ?? 0}
          </span>
        </div>
      </Link>

      {user && (
        <button
          type="button"
          aria-label={isFav ? t('product.remove') : t('product.save')}
          aria-pressed={isFav}
          disabled={toggleFavorite.isPending}
          onClick={() => toggleFavorite.mutate()}
          className={cn(
            'absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full shadow-sm transition hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            isFav
              ? 'bg-brand-orange text-white'
              : 'bg-white/90 text-slate-700 backdrop-blur hover:bg-white',
          )}
        >
          <Heart className={cn('h-4.5 w-4.5', isFav && 'fill-current')} />
        </button>
      )}

      <div className="flex flex-1 flex-col gap-2.5 p-4 sm:p-5">
        <Link
          to={href}
          className="line-clamp-2 font-display text-base font-semibold leading-snug transition-colors group-hover:text-brand-orange"
        >
          {product.title}
        </Link>

        <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin className="h-4 w-4 shrink-0 text-brand-orange/80" />
          <span className="truncate">{formatLocation(product)}</span>
        </p>

        <div className="mt-auto flex items-end justify-between gap-2 border-t pt-3">
          <p
            className="font-display text-lg font-bold text-brand"
            title={formatPrice(product.price, product.currency)}
          >
            {formatCompactPrice(product.price)}
            <span className="sr-only"> {product.currency}</span>
          </p>
          {product.category && (
            <Badge variant="secondary" className="max-w-[45%] truncate">
              {product.category.name}
            </Badge>
          )}
        </div>
      </div>
    </article>
  );
}
