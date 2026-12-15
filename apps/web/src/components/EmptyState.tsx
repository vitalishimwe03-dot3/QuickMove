import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SearchX } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface EmptyStateProps {
  title?: string;
  hint?: string;
  actionLabel?: string;
  actionTo?: string;
}

export function EmptyState({ title, hint, actionLabel, actionTo = '/browse' }: EmptyStateProps) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-card px-6 py-14 text-center">
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <SearchX className="h-7 w-7" />
      </span>
      <h3 className="font-display text-lg font-semibold">
        {title ?? t('common.noResults', { defaultValue: 'Nothing found' })}
      </h3>
      <p className="max-w-md text-sm text-muted-foreground">
        {hint ?? t('common.noResultsHint', { defaultValue: 'Try adjusting your search or filters.' })}
      </p>
      <Button asChild variant="brand" className="mt-2">
        <Link to={actionTo}>{actionLabel ?? t('common.browseListings', { defaultValue: 'Browse listings' })}</Link>
      </Button>
    </div>
  );
}