import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-20 text-center">
        <span className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-brand/10 text-brand dark:text-white">
          <Compass className="h-8 w-8" />
        </span>
        <h1 className="font-display text-4xl font-bold">404</h1>
        <p className="font-display text-xl font-semibold">{t('errors.notFound', { defaultValue: 'Page not found' })}</p>
        <p className="max-w-md text-sm text-muted-foreground">
          {t('errors.notFoundHint', { defaultValue: "The page you're looking for doesn't exist or has moved." })}
        </p>
        <div className="flex gap-2">
          <Button asChild variant="brand">
            <Link to="/">{t('errors.goHome', { defaultValue: 'Go home' })}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/browse">{t('nav.browse')}</Link>
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
}