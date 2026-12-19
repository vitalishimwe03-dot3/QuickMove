import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, AlertCircle } from 'lucide-react';
import { authApi, isApiError } from '@qmr/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { success as toastSuccess } from '@/stores/toastStore';

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(254),
});
type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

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

export function ForgotPasswordPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({ resolver: zodResolver(forgotPasswordSchema) });

  async function onSubmit(values: ForgotPasswordValues) {
    setServerError(null);
    try {
      await authApi.forgotPassword({ email: values.email });
      toastSuccess(t('auth.forgotPasswordSent', { defaultValue: 'Reset instructions sent' }));
      navigate('/login');
    } catch (err) {
      setServerError(isApiError(err) ? err.message : t('errors.networkError', { defaultValue: 'Unable to reach the server' }));
    }
  }

  return (
    <AuthShell
      title={t('auth.forgotPasswordTitle', { defaultValue: 'Forgot password?' })}
      description={t('auth.forgotPasswordDescription', { defaultValue: "Enter your email and we'll send you a link to reset your password." })}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive" role="alert">
            {serverError}
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="forgot-email">{t('auth.email', { defaultValue: 'Email address' })}</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="forgot-email"
              type="email"
              autoComplete="email"
              className="pl-9"
              aria-invalid={!!errors.email}
              {...register('email')}
            />
          </div>
          <FieldError message={errors.email?.message} />
        </div>
        <Button type="submit" variant="brand" className="w-full" disabled={isSubmitting}>
          {isSubmitting ? t('common.sending') : t('auth.sendResetLink', { defaultValue: 'Send reset link' })}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          {t('auth.rememberPassword', { defaultValue: 'Remember your password?' })}{' '}
          <Link to="/login" className="font-semibold text-brand-orange hover:underline">
            {t('auth.signIn')}
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export default ForgotPasswordPage;