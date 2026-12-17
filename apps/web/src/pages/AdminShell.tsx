import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Users,
  Inbox,
  Megaphone,
  Settings as SettingsIcon,
  ScrollText,
  ShieldCheck,
  LogOut,
  Home,
  Plus,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
} from 'lucide-react';
import { isApiError, statsApi } from '@qmr/api-client';
import type { DashboardStats } from '@qmr/shared-types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton, RowSkeleton } from '@/components/ui/skeleton';
import { useAuthStore, selectIsStaff } from '@/stores/authStore';
import { useUiStore } from '@/stores/uiStore';
import { cn } from '@/lib/utils';

export const ADMIN_NAV = [
  { to: '/admin', key: 'admin.dashboard', Icon: LayoutDashboard, end: true },
  { to: '/admin/products', key: 'admin.products', Icon: Package, end: false },
  { to: '/admin/categories', key: 'admin.categories', Icon: FolderTree, end: false },
  { to: '/admin/customers', key: 'admin.customers', Icon: Users, end: false },
  { to: '/admin/inquiries', key: 'admin.inquiries', Icon: Inbox, end: false },
  { to: '/admin/advertisements', key: 'admin.advertisements', Icon: Megaphone, end: false },
  { to: '/admin/settings', key: 'admin.settings', Icon: SettingsIcon, end: false },
  { to: '/admin/roles', key: 'admin.rolePermissions', Icon: ShieldCheck, end: false },
  { to: '/admin/audit-logs', key: 'admin.auditLogs', Icon: ScrollText, end: false },
] as const;

export function AdminLayout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isStaff = useAuthStore(selectIsStaff);
  const logout = useAuthStore((s) => s.logout);
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user || !isStaff) {
    return (
      <div className="page-container flex max-w-lg flex-col items-center gap-4 py-20 text-center">
        <CircleAlert className="h-12 w-12 text-brand-orange" />
        <h1 className="font-display text-2xl font-bold">
          {t('admin.noAccess', { defaultValue: "You don't have access to this area" })}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t('admin.noAccessHint', {
            defaultValue: 'Ask an administrator for the required permission.',
          })}
        </p>
        {user ? (
          <Button asChild variant="outline">
            <Link to="/">
              <Home className="h-4 w-4" /> {t('nav.home')}
            </Link>
          </Button>
        ) : (
          <Button asChild variant="brand">
            <Link to="/login?next=/admin">{t('nav.login')}</Link>
          </Button>
        )}
      </div>
    );
  }

  const nav = (
    <nav className="space-y-1" aria-label="Admin">
      {ADMIN_NAV.filter(({ to }) => to !== '/admin/roles' || user.role === 'SUPER_ADMIN').map(
        ({ to, key, Icon, end }) => {
          const label = t(key, { defaultValue: key.split('.')[1] });
          return (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileOpen(false)}
              title={sidebarCollapsed ? label : undefined}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center gap-3 rounded-xl py-2 pl-2 pr-3 text-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background',
                  sidebarCollapsed && 'lg:justify-center lg:px-2 lg:gap-0',
                  isActive
                    ? 'bg-brand text-white shadow-sm dark:bg-brand-soft'
                    : 'text-foreground/80 hover:bg-secondary hover:text-foreground',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors',
                      isActive
                        ? 'bg-white/15 text-white'
                        : 'bg-secondary text-brand dark:bg-white/10 dark:text-white group-hover:bg-brand-orange/10 group-hover:text-brand-orange',
                    )}
                  >
                    <Icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2.2 : 2} />
                  </span>
                  <span
                    className={cn(
                      'truncate',
                      sidebarCollapsed && 'lg:sr-only',
                    )}
                  >
                    {label}
                  </span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-brand-orange"
                    />
                  )}
                </>
              )}
            </NavLink>
          );
        },
      )}
      <div className="mt-3 border-t pt-3">
        <Link
          to="/"
          title={sidebarCollapsed ? t('nav.home') : undefined}
          className={cn(
            'group flex items-center gap-3 rounded-xl py-2 pl-2 pr-3 text-sm font-medium text-foreground/80 transition-colors hover:bg-secondary hover:text-foreground',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background',
            sidebarCollapsed && 'lg:justify-center lg:px-2 lg:gap-0',
          )}
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-brand transition-colors dark:bg-white/10 dark:text-white group-hover:bg-brand-orange/10 group-hover:text-brand-orange"
          >
            <Home className="h-[18px] w-[18px]" />
          </span>
          <span className={cn(sidebarCollapsed && 'lg:sr-only')}>{t('nav.home')}</span>
        </Link>
        <button
          type="button"
          title={sidebarCollapsed ? t('common.signOut') : undefined}
          className={cn(
            'group flex w-full items-center gap-3 rounded-xl py-2 pl-2 pr-3 text-left text-sm font-medium text-destructive transition-colors hover:bg-destructive/10',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background',
            sidebarCollapsed && 'lg:justify-center lg:px-2 lg:gap-0',
          )}
          onClick={async () => {
            await logout();
            navigate('/');
          }}
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-destructive/10 text-destructive transition-colors group-hover:bg-destructive/20"
          >
            <LogOut className="h-[18px] w-[18px]" />
          </span>
          <span className={cn(sidebarCollapsed && 'lg:sr-only')}>{t('common.signOut')}</span>
        </button>
      </div>
    </nav>
  );

  return (
    <div
      className={cn(
        'mx-auto grid w-full max-w-[1440px] gap-5 px-4 py-6 transition-[grid-template-columns] duration-200 sm:px-6 lg:gap-6 lg:px-8',
        sidebarCollapsed
          ? 'lg:grid-cols-[80px_minmax(0,1fr)]'
          : 'lg:grid-cols-[252px_minmax(0,1fr)]',
      )}
    >
      <aside className="hidden lg:block">
        <div
          className={cn(
            'sticky top-24 rounded-2xl border bg-card p-3 shadow-sm',
            !sidebarCollapsed && 'p-4',
          )}
        >
          <div
            className={cn(
              'mb-4 flex items-center gap-2',
              sidebarCollapsed ? 'flex-col' : 'justify-between',
            )}
          >
            <div
              className={cn(
                'flex min-w-0 items-center gap-2.5',
                sidebarCollapsed && 'justify-center',
              )}
            >
              <Link
                to="/"
                aria-label={t('nav.home')}
                title={sidebarCollapsed ? t('nav.home') : undefined}
                className="shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <img
                  src="/quickmove-mark.svg"
                  alt=""
                  className="h-10 w-10 rounded-xl shadow-sm ring-1 ring-black/5 transition-transform duration-200 hover:-translate-y-0.5"
                />
              </Link>
              {!sidebarCollapsed && (
                <div className="min-w-0 leading-none">
                  <p className="truncate font-display text-[15px] font-extrabold tracking-tight text-brand dark:text-white">
                    Quick Move
                  </p>
                  <p className="mt-1 text-[10px] font-bold tracking-[0.3em] text-brand-orange">
                    RWANDA
                  </p>
                  <p className="mt-1.5 truncate text-[11px] font-medium text-muted-foreground">
                    {t('admin.pageTitle', { defaultValue: 'Administrator' })}
                  </p>
                </div>
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="shrink-0"
              aria-label={
                sidebarCollapsed ? 'Expand admin navigation' : 'Collapse admin navigation'
              }
              aria-expanded={!sidebarCollapsed}
              onClick={toggleSidebar}
              title={sidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
            >
              {sidebarCollapsed ? (
                <ChevronRight className="h-4 w-4" />
              ) : (
                <ChevronLeft className="h-4 w-4" />
              )}
            </Button>
          </div>
          {nav}
          <div
            className={cn(
              'mt-3 flex items-center gap-3 border-t px-2 pt-3',
              sidebarCollapsed && 'justify-center px-0',
            )}
          >
            <span
              aria-hidden="true"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-bold text-white ring-2 ring-brand-orange/30 dark:bg-white/15"
            >
              {(user.name || user.email)
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((part) => part[0])
                .join('')
                .toUpperCase() || '?'}
            </span>
            <span className={cn('min-w-0', sidebarCollapsed && 'sr-only')}>
              <span className="block truncate text-sm font-semibold">{user.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
            </span>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <div className="mb-4 lg:hidden">
          <Button
            type="button"
            variant="outline"
            className="w-full justify-between"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
          >
            {t('admin.pageTitle', { defaultValue: 'Administrator' })}
            <ChevronRight
              className={cn('h-4 w-4 transition-transform', mobileOpen && 'rotate-90')}
            />
          </Button>
          {mobileOpen && <div className="mt-2 rounded-xl border bg-card p-3">{nav}</div>}
        </div>
        <Outlet />
      </div>
    </div>
  );
}

export function PageTitle({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="font-display text-2xl font-bold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, 'success' | 'warning' | 'destructive' | 'muted' | 'secondary'> = {
    ACTIVE: 'success',
    PENDING: 'warning',
    NEW: 'warning',
    DRAFT: 'muted',
    EXPIRED: 'destructive',
    REJECTED: 'destructive',
    PAUSED: 'muted',
    CONTACTED: 'secondary',
    CLOSED: 'muted',
    SUSPENDED: 'destructive',
    INACTIVE: 'muted',
  };
  return <Badge variant={variants[status] ?? 'muted'}>{status}</Badge>;
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (p: number) => void;
}) {
  const { t } = useTranslation();
  if (totalPages <= 1) return null;
  return (
    <div className="mt-5 flex items-center justify-center gap-3">
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
      >
        <ChevronLeft className="h-4 w-4" /> {t('common.previous')}
      </Button>
      <span className="text-sm text-muted-foreground">
        {t('common.page')} {page} {t('common.of')} {totalPages}
      </span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
      >
        {t('common.next')} <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}

export function ApiErrorBanner({ error }: { error: unknown }) {
  const { t } = useTranslation();
  return (
    <p
      className="rounded-xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
      role="alert"
    >
      {isApiError(error)
        ? error.message
        : t('errors.serverError', { defaultValue: 'Something went wrong' })}
    </p>
  );
}

function StatCard({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <Card className={cn(accent && 'border-brand-orange/60')}>
      <CardContent className="p-5">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <p className="mt-1 font-display text-3xl font-bold">{value.toLocaleString()}</p>
      </CardContent>
    </Card>
  );
}

export function AdminDashboardPage() {
  const { t } = useTranslation();
  const stats = useQuery({ queryKey: ['admin', 'stats'], queryFn: () => statsApi.dashboard() });
  const activity = useQuery({
    queryKey: ['admin', 'activity'],
    queryFn: () => statsApi.activity(8),
    retry: false,
  });
  const inquiriesChart = useQuery({
    queryKey: ['admin', 'inquiries-chart'],
    queryFn: () => statsApi.inquiriesPerDay(14),
    retry: false,
  });
  const byCategory = useQuery({
    queryKey: ['admin', 'by-category'],
    queryFn: () => statsApi.productsByCategory(),
    retry: false,
  });

  const s: DashboardStats | undefined = stats.data;
  const chartMax = Math.max(1, ...(inquiriesChart.data ?? []).map((d) => d.value));
  const catMax = Math.max(1, ...(byCategory.data ?? []).map((d) => d.value));

  return (
    <div>
      <PageTitle
        title={t('admin.dashboard')}
        subtitle={t('admin.overview', { defaultValue: 'Overview' })}
      />
      {stats.isLoading ? (
        <RowSkeleton count={6} />
      ) : stats.isError || !s ? (
        <ApiErrorBanner error={stats.error} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard label={t('admin.totalProducts')} value={s.totalProducts} />
            <StatCard label={t('admin.publishedProducts')} value={s.publishedProducts} />
            <StatCard
              label={t('admin.pendingProducts')}
              value={s.pendingProducts}
              accent={s.pendingProducts > 0}
            />
            <StatCard label={t('admin.expiredProducts')} value={s.expiredProducts} />
            <StatCard label={t('admin.totalCategories')} value={s.totalCategories} />
            <StatCard label={t('admin.totalCustomers')} value={s.totalCustomers} />
            <StatCard
              label={t('admin.newInquiries')}
              value={s.newInquiries}
              accent={s.newInquiries > 0}
            />
            <StatCard label={t('admin.totalInquiries')} value={s.totalInquiries} />
            <StatCard label={t('admin.activeAds')} value={s.activeAds} />
            <StatCard label={t('admin.pendingAds')} value={s.pendingAds} />
            <StatCard label={t('admin.featuredAds')} value={s.featuredAds} />
            <StatCard label={t('admin.expiredAds')} value={s.expiredAds} />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>
                  {t('admin.inquiriesChart', { defaultValue: 'Inquiries per day' })}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {inquiriesChart.isLoading ? (
                  <Skeleton className="h-40 w-full" />
                ) : (inquiriesChart.data ?? []).length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    {t('common.noResults')}
                  </p>
                ) : (
                  <div
                    className="flex h-40 items-end gap-1"
                    role="img"
                    aria-label={t('admin.inquiriesChart', { defaultValue: 'Inquiries per day' })}
                  >
                    {(inquiriesChart.data ?? []).map((point) => (
                      <div
                        key={point.label}
                        className="flex min-w-0 flex-1 flex-col items-center gap-1"
                      >
                        <div
                          className="w-full rounded-t bg-brand-orange transition-all"
                          style={{ height: `${Math.max(4, (point.value / chartMax) * 140)}px` }}
                          title={`${point.label}: ${point.value}`}
                        />
                        <span className="w-full truncate text-center text-[10px] text-muted-foreground">
                          {point.label.slice(5)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>
                  {t('admin.productsChart', { defaultValue: 'Products by category' })}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {byCategory.isLoading ? (
                  <Skeleton className="h-40 w-full" />
                ) : (byCategory.data ?? []).every((d) => d.value === 0) ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    {t('common.noResults')}
                  </p>
                ) : (
                  (byCategory.data ?? [])
                    .filter((d) => d.value > 0)
                    .map((point) => (
                      <div key={point.label} className="flex items-center gap-3 text-sm">
                        <span className="w-32 shrink-0 truncate font-medium">{point.label}</span>
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-brand"
                            style={{ width: `${(point.value / catMax) * 100}%` }}
                          />
                        </div>
                        <span className="w-10 text-right tabular-nums text-muted-foreground">
                          {point.value}
                        </span>
                      </div>
                    ))
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="mt-6">
            <CardHeader>
              <CardTitle>
                {t('admin.recentActivity', { defaultValue: 'Recent activity' })}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {activity.isLoading ? (
                <RowSkeleton count={5} />
              ) : activity.isError || (activity.data ?? []).length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {t('common.noResults')}
                </p>
              ) : (
                <ul className="divide-y">
                  {(activity.data ?? []).map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-baseline justify-between gap-2 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{item.description}</p>
                        <p className="text-xs text-muted-foreground">{item.userName ?? '—'}</p>
                      </div>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild variant="brand">
              <Link to="/admin/products">
                <Plus className="h-4 w-4" />{' '}
                {t('admin.newProduct', { defaultValue: 'New listing' })}
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/admin/inquiries">
                <Inbox className="h-4 w-4" /> {t('admin.newInquiries')} ({s.newInquiries})
              </Link>
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
