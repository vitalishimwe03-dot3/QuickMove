import { useState } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  Heart,
  Menu,
  X,
  Search,
  Sun,
  Moon,
  Monitor,
  LayoutDashboard,
  LogOut,
  ChevronDown,
  Bell,
} from 'lucide-react';
import { notificationApi } from '@qmr/api-client';
import { setLanguage } from '@/i18n';
import { useAuthStore, selectIsStaff } from '@/stores/authStore';
import { useUiStore, type Theme } from '@/stores/uiStore';
import { useSettings } from '@/lib/hooks';
import { settingValue } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

function Logo() {
  const settings = useSettings();
  const logo = settingValue<string>(settings, 'company.logo', '');
  const name = settingValue<string>(settings, 'company.name', 'Quick Move Rwanda');
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label={name}>
      {logo ? (
        <img src={logo} alt="" className="h-9 w-auto max-w-[160px] object-contain" />
      ) : (
        <img
          src="/quickmove-mark.svg"
          alt=""
          className="h-10 w-10 shrink-0 object-contain"
        />
      )}
      <span className="hidden font-display text-base font-bold leading-tight text-brand dark:text-white sm:block">
        {name}
        <span className="block text-[11px] font-medium tracking-wide text-brand-orange">
          RWANDA
        </span>
      </span>
    </Link>
  );
}

function ThemeToggle() {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const next: Record<Theme, Theme> = { light: 'dark', dark: 'system', system: 'light' };
  const Icon = theme === 'dark' ? Moon : theme === 'system' ? Monitor : Sun;
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="Toggle theme"
      title={theme}
      onClick={() => setTheme(next[theme])}
    >
      <Icon className="h-5 w-5" />
    </Button>
  );
}

function LanguageToggle() {
  const { i18n } = useTranslation();
  const lang = i18n.language?.startsWith('rw') ? 'rw' : 'en';
  return (
    <div
      className="flex items-center rounded-full border p-0.5 text-xs font-semibold"
      role="group"
      aria-label="Language"
    >
      {(['en', 'rw'] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLanguage(l)}
          aria-pressed={lang === l}
          className={cn(
            'rounded-full px-2.5 py-1 uppercase transition',
            lang === l ? 'bg-brand text-white' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function NotificationBell() {
  const user = useAuthStore((s) => s.user);
  const { data } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationApi.list(),
    enabled: Boolean(user),
    refetchInterval: 60_000,
  });
  const unread = (data ?? []).filter((n) => !n.read).length;
  if (!user) return null;
  return (
    <Button asChild variant="ghost" size="icon" className="relative" aria-label="Notifications">
      <Link to="/notifications">
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-1 top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-orange px-1 text-[10px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </Link>
    </Button>
  );
}

const NAV = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/browse', key: 'nav.browse', end: false },
  { to: '/categories', key: 'nav.categories', end: false },
  { to: '/contact', key: 'nav.contact', end: false },
] as const;

export function Header() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const isStaff = useAuthStore(selectIsStaff);
  const logout = useAuthStore((s) => s.logout);
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen);
  const setMobileNav = useUiStore((s) => s.setMobileNav);
  const [query, setQuery] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = query.trim();
    navigate(q ? `/browse?q=${encodeURIComponent(q)}` : '/browse');
    setMobileNav(false);
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      'rounded-md px-3 py-2 text-sm font-medium transition hover:bg-secondary',
      isActive && 'text-brand dark:text-white bg-secondary/70',
    );

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur-xl">
      <div className="page-container flex h-[68px] items-center gap-3">
        <Logo />

        <nav className="ml-3 hidden items-center gap-1 lg:flex" aria-label="Primary">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={navLinkClass}>
              {t(item.key)}
            </NavLink>
          ))}
          {user && (
            <NavLink to="/favorites" className={navLinkClass}>
              {t('nav.favorites')}
            </NavLink>
          )}
        </nav>

        <form
          onSubmit={submitSearch}
          className="mx-auto hidden w-full max-w-md md:block"
          role="search"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('home.searchPlaceholder', {
                defaultValue: 'Search houses, cars, land…',
              })}
              className="h-10 w-full rounded-full border bg-background pl-9 pr-4 text-sm outline-none transition focus:ring-2 focus:ring-ring"
              aria-label={t('common.search')}
            />
          </div>
        </form>

        <div className="ml-auto flex items-center gap-1.5">
          <span className="hidden sm:inline-flex">
            <LanguageToggle />
          </span>
          <ThemeToggle />
          <NotificationBell />

          {user ? (
            <div className="relative">
              <Button
                type="button"
                variant="ghost"
                className="gap-1.5 px-2"
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                onClick={() => setAccountOpen((v) => !v)}
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
                  {user.name
                    .split(/\s+/)
                    .slice(0, 2)
                    .map((p) => p[0])
                    .join('')
                    .toUpperCase()}
                </span>
                <span className="hidden max-w-[120px] truncate text-sm font-medium xl:block">
                  {user.name}
                </span>
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </Button>
              {accountOpen && (
                <>
                  <button
                    type="button"
                    aria-label="Close account menu"
                    className="fixed inset-0 z-10 cursor-default"
                    onClick={() => setAccountOpen(false)}
                  />
                  <div
                    role="menu"
                    className="absolute right-0 z-20 mt-2 w-56 overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-xl"
                  >
                    <div className="border-b px-4 py-3">
                      <p className="truncate text-sm font-semibold">{user.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                    </div>
                    <Link
                      to="/favorites"
                      role="menuitem"
                      className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-secondary"
                      onClick={() => setAccountOpen(false)}
                    >
                      <Heart className="h-4 w-4" /> {t('nav.favorites')}
                    </Link>
                    {isStaff && (
                      <Link
                        to="/admin"
                        role="menuitem"
                        className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-secondary"
                        onClick={() => setAccountOpen(false)}
                      >
                        <LayoutDashboard className="h-4 w-4" /> {t('nav.dashboard')}
                      </Link>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-destructive hover:bg-destructive/10"
                      onClick={async () => {
                        setAccountOpen(false);
                        await logout();
                        navigate('/');
                      }}
                    >
                      <LogOut className="h-4 w-4" /> {t('common.signOut')}
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Button asChild variant="ghost" size="sm">
                <Link to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`}>
                  {t('nav.login')}
                </Link>
              </Button>
              <Button asChild variant="accent" size="sm">
                <Link to="/register">{t('nav.register')}</Link>
              </Button>
            </div>
          )}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNav(!mobileNavOpen)}
          >
            {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {mobileNavOpen && (
        <div className="absolute inset-x-0 top-full z-50 h-[calc(100dvh-68px)] lg:hidden">
          <button
            type="button"
            className="absolute inset-0 h-full w-full cursor-default bg-black/35"
            aria-label="Close navigation"
            onClick={() => setMobileNav(false)}
          />
          <div className="relative max-h-full overflow-y-auto border-t bg-background shadow-xl">
            <div className="page-container space-y-1 py-4">
              <form onSubmit={submitSearch} className="pb-2 md:hidden" role="search">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={t('home.searchPlaceholder', {
                      defaultValue: 'Search houses, cars, land…',
                    })}
                    className="h-10 w-full rounded-full border bg-background pl-9 pr-4 text-sm outline-none focus:ring-2 focus:ring-ring"
                    aria-label={t('common.search')}
                  />
                </div>
              </form>
              <div className="flex items-center justify-between border-b pb-3 sm:hidden">
                <LanguageToggle />
                <span className="text-xs text-muted-foreground">Quick Move Rwanda</span>
              </div>
              {NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'block rounded-md px-3 py-2.5 text-sm font-medium hover:bg-secondary',
                      isActive && 'bg-secondary',
                    )
                  }
                  onClick={() => setMobileNav(false)}
                >
                  {t(item.key)}
                </NavLink>
              ))}
              {user && (
                <>
                  <NavLink
                    to="/favorites"
                    className="block rounded-md px-3 py-2.5 text-sm font-medium hover:bg-secondary"
                    onClick={() => setMobileNav(false)}
                  >
                    {t('nav.favorites')}
                  </NavLink>
                  {isStaff && (
                    <NavLink
                      to="/admin"
                      className="block rounded-md px-3 py-2.5 text-sm font-medium hover:bg-secondary"
                      onClick={() => setMobileNav(false)}
                    >
                      {t('nav.dashboard')}
                    </NavLink>
                  )}
                  <button
                    type="button"
                    className="block w-full rounded-md px-3 py-2.5 text-left text-sm font-medium text-destructive hover:bg-destructive/10"
                    onClick={async () => {
                      setMobileNav(false);
                      await logout();
                      navigate('/');
                    }}
                  >
                    {t('common.signOut')}
                  </button>
                </>
              )}
              {!user && (
                <div className="flex gap-2 pt-2">
                  <Button asChild variant="outline" className="flex-1">
                    <Link to="/login" onClick={() => setMobileNav(false)}>
                      {t('nav.login')}
                    </Link>
                  </Button>
                  <Button asChild variant="accent" className="flex-1">
                    <Link to="/register" onClick={() => setMobileNav(false)}>
                      {t('nav.register')}
                    </Link>
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
