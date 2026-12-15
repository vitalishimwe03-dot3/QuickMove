import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'react-router-dom';
import { settingsApi } from '@qmr/api-client';
import { settingValue } from '@/lib/utils';

export function useSettings(): Record<string, unknown> {
  const { data } = useQuery({
    queryKey: ['settings'],
    queryFn: () => settingsApi.public(),
    staleTime: 5 * 60 * 1000,
  });
  return data?.values ?? {};
}

export function useCompanyName(): string {
  const settings = useSettings();
  return settingValue<string>(settings, 'company.name', 'Quick Move Rwanda');
}

/** Scroll to top on route change (keeps the sticky header offset sane). */
export function useScrollToTop(): void {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
}

/** Debounce a fast-changing value (search boxes). */
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState<T>(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}