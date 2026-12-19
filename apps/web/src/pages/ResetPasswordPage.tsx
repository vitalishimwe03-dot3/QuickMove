import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Lock, AlertCircle } from 'lucide-react';
import { authApi, isApiError } from '@qmr/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { error as toastError, success as toastSuccess } from '@/stores/toastStore';

const resetPasswordSchema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters').max(128, 'Password is too long'),
  confirmPassword: z.string().min(1, 'Please confirm your password'),
}).refine((v) => v.password === v.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});
type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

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

export function ResetPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [serverError, setServerError] = useState<string | null>(null);
  const [tokenMissing, setTokenMissing] = useState(false);

  const token = searchParams.get('token');

  useEffect(() => {
    if (!token) {
      setTokenMissing(true);
    }
  }, [token]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({ resolver: zodResolver(resetPasswordSchema) });

  async function onSubmit(values: ResetPasswordValues) {
    setServerError(null);
    if (!token) return;
    try {
      await authApi.resetPassword({ token, password: values.password });
      toastSuccess(t('auth.passwordResetSuccess', { defaultValue: 'Your password has been reset.' }));
      navigate('/login');
    } catch (err) {
      setServerError(isApiError(err) ? err.message : t('errors.networkError', { defaultValue: 'Unable to reach the server' }));
    }
  }

  return (
    <AuthShell
      title={t('auth.resetPasswordTitle', { defaultValue: 'Reset your password' })}
      description={t('auth.resetPasswordDescription', { defaultValue: 'Choose a new password for your account.' })}
    >
      {tokenMissing ? (
        <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive" role="alert">
          {t('auth.invalidResetToken', { defaultValue: 'Invalid or missing reset link. Please request a new one.' })}
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {serverError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive" role="alert">
              {serverError}
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="reset-password">{t('auth.password', { defaultValue: 'New password' })}</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                className="pl-9"
                aria-invalid={!!errors.password}
                {...register('password')}
              />
            </div>
            <FieldError message={errors.password?.message} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reset-confirm">{t('auth.confirmPassword', { defaultValue: 'Confirm new password' })}</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="reset-confirm"
                type="password"
                autoComplete="new-password"
                className="pl-9"
                aria-invalid={!!errors.confirmPassword}
                {...register('confirmPassword')}
              />
            </div>
            <FieldError message={errors.confirmPassword?.message} />
          </div>
          <Button type="submit" variant="brand" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? t('common.saving') : t('auth.resetPassword', { defaultValue: 'Reset password' })}
          </Button>
          <p className="text-center text-sm text-muted-foreground">
            {t('auth.backToLogin', { defaultValue: 'Back to' })}{' '}
            <Link to="/login" className="font-semibold text-brand-orange hover:underline">
              {t('auth.signIn')}
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}

export default ResetPasswordPage;