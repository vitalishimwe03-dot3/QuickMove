import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Lock, Mail, User, Phone, AlertCircle } from 'lucide-react';
import { authApi, isApiError, tokenStore } from '@qmr/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuthStore } from '@/stores/authStore';
import { success as toastSuccess } from '@/stores/toastStore';
import { cn } from '@/lib/utils';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email').max(254),
  password: z.string().min(1, 'Password is required'),
});
type LoginValues = z.infer<typeof loginSchema>;

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  email: z.string().trim().email('Enter a valid email').max(254),
  phone: z.string().trim().max(20).optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Password must contain a letter')
    .regex(/[0-9]/, 'Password must contain a number'),
  confirmPassword: z.string().min(1, 'Please confirm your password'),
}).refine((v) => v.password === v.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});
type RegisterValues = z.infer<typeof registerSchema>;

function AuthShell({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <div className="page-container flex justify-center py-12">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p className="flex items-center gap-1 text-sm text-destructive" role="alert">
      <AlertCircle className="h-3.5 w-3.5" /> {message}
    </p>
  );
}

function PasswordInput({
  id,
  autoComplete,
  registerProps,
  hasError,
}: {
  id: string;
  autoComplete: string;
  registerProps: ReturnType<ReturnType<typeof useForm<LoginValues>>["register"]> | ReturnType<ReturnType<typeof useForm<RegisterValues>>["register"]>;
  hasError?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        id={id}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        className="pl-9 pr-10"
        aria-invalid={hasError}
        {...registerProps}
      />
      <button
        type="button"
        aria-label={visible ? 'Hide password' : 'Show password'}
        onClick={() => setVisible((v) => !v)}
        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function safeNext(searchParams: URLSearchParams): string {
  const next = searchParams.get('next');
  if (!next || !next.startsWith('/') || next.startsWith('//')) return '/favorites';
  return next;
}

export function LoginPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setUser = useAuthStore((s) => s.set_user);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  // Already signed in → bounce home (or to the requested page).
  const user = useAuthStore((s) => s.user);
  useEffect(() => {
    if (user) navigate(safeNext(searchParams), { replace: true });
  }, [user, navigate, searchParams]);

  async function onSubmit(values: LoginValues) {
    setServerError(null);
    try {
      const session = await authApi.login(values);
      tokenStore.set(session.accessToken);
      setUser(session.user);
      toastSuccess(t('auth.login', { defaultValue: 'Welcome back' }));
      navigate(safeNext(searchParams), { replace: true });
    } catch (err) {
      setServerError(isApiError(err) ? err.message : t('errors.networkError', { defaultValue: 'Unable to reach the server' }));
    }
  }

  return (
    <AuthShell
      title={t('auth.welcomeBack', { defaultValue: 'Welcome back' })}
      description={t('auth.signInCta', { defaultValue: 'Sign in to your account' })}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive" role="alert">
            {serverError}
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="login-email">{t('auth.email', { defaultValue: 'Email address' })}</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              className="pl-9"
              aria-invalid={!!errors.email}
              {...register('email')}
            />
          </div>
          <FieldError message={errors.email?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="login-password">{t('auth.password', { defaultValue: 'Password' })}</Label>
          <PasswordInput id="login-password" autoComplete="current-password" registerProps={register('password')} hasError={!!errors.password} />
          <FieldError message={errors.password?.message} />
        </div>
        <Button type="submit" variant="brand" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? t('common.loading') : t('auth.login', { defaultValue: 'Sign in' })}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          {t('auth.noAccount', { defaultValue: "Don't have an account?" })}{' '}
          <Link to="/register" className="font-semibold text-brand-orange hover:underline">
            {t('auth.register')}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setUser = useAuthStore((s) => s.set_user);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

  const user = useAuthStore((s) => s.user);
  useEffect(() => {
    if (user) navigate(safeNext(searchParams), { replace: true });
  }, [user, navigate, searchParams]);

  async function onSubmit(values: RegisterValues) {
    setServerError(null);
    try {
      const session = await authApi.register({
        name: values.name,
        email: values.email,
        password: values.password,
        phone: values.phone?.trim() || undefined,
      });
      tokenStore.set(session.accessToken);
      setUser(session.user);
      toastSuccess(t('auth.createAccountSuccess', { defaultValue: 'Account created — welcome!' }));
      navigate(safeNext(searchParams), { replace: true });
    } catch (err) {
      setServerError(isApiError(err) ? err.message : t('errors.networkError', { defaultValue: 'Unable to reach the server' }));
    }
  }

  return (
    <AuthShell
      title={t('auth.createYourAccount', { defaultValue: 'Create your account' })}
      description={t('auth.registerCta', { defaultValue: 'Join Quick Move Rwanda' })}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive" role="alert">
            {serverError}
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="reg-name">{t('auth.name', { defaultValue: 'Full name' })}</Label>
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="reg-name" autoComplete="name" className="pl-9" aria-invalid={!!errors.name} {...register('name')} />
          </div>
          <FieldError message={errors.name?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-email">{t('auth.email', { defaultValue: 'Email address' })}</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="reg-email" type="email" autoComplete="email" className="pl-9" aria-invalid={!!errors.email} {...register('email')} />
          </div>
          <FieldError message={errors.email?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-phone">{t('auth.phone', { defaultValue: 'Phone number' })} <span className="font-normal text-muted-foreground">({t('common.optional')})</span></Label>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input id="reg-phone" type="tel" autoComplete="tel" placeholder="+250 788 000 000" className="pl-9" aria-invalid={!!errors.phone} {...register('phone')} />
          </div>
          <FieldError message={errors.phone?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-password">{t('auth.password')}</Label>
          <PasswordInput id="reg-password" autoComplete="new-password" registerProps={register('password')} hasError={!!errors.password} />
          <FieldError message={errors.password?.message} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reg-confirm">{t('auth.confirmPassword', { defaultValue: 'Confirm password' })}</Label>
          <PasswordInput id="reg-confirm" autoComplete="new-password" registerProps={register('confirmPassword')} hasError={!!errors.confirmPassword} />
          <FieldError message={errors.confirmPassword?.message} />
        </div>
        <Button type="submit" variant="brand" className={cn('w-full')} disabled={isSubmitting}>
          {isSubmitting ? t('common.loading') : t('auth.register')}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          {t('auth.haveAccount', { defaultValue: 'Already have an account?' })}{' '}
          <Link to="/login" className="font-semibold text-brand-orange hover:underline">
            {t('auth.login')}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}