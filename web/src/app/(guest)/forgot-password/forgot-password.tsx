'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { MailCheck } from 'lucide-react';
import { Button, FieldError, Input, Label, buttonVariants, toast } from '@/components/ui';
import { AuthCard } from '@/components/auth/auth-card';
import { DemoHint } from '@/components/auth/demo-hint';
import { authApi, errorMessage } from '@/lib/api';
import { maskEmail } from '@/lib/format';
import { useCountdown } from '@/hooks/use-countdown';

const schema = z.object({ email: z.string().trim().pipe(z.email('Enter a valid email address')) });

export function ForgotPassword() {
  const params = useSearchParams();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [demoLink, setDemoLink] = useState<string | undefined>();
  const [resending, setResending] = useState(false);
  const { seconds, start } = useCountdown(0);

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { email: params.get('email') ?? '' },
  });
  useEffect(() => {
    if (!sentTo) setFocus('email');
  }, [setFocus, sentTo]);

  const send = async (email: string) => {
    const res = await authApi.forgotPassword(email);
    setDemoLink(res.demoLink);
    setSentTo(email);
    start(30);
  };

  const onSubmit = async ({ email }: { email: string }) => {
    try {
      await send(email.trim().toLowerCase());
    } catch (err) {
      setError('email', { message: errorMessage(err) });
    }
  };

  const resend = async () => {
    if (!sentTo) return;
    setResending(true);
    try {
      await send(sentTo);
      toast.success('Reset link sent again');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setResending(false);
    }
  };

  if (sentTo) {
    return (
      <AuthCard stepKey="sent" title="Check your inbox" onBack={() => setSentTo(null)}>
        <div className="flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft">
            <MailCheck className="h-7 w-7 text-accent" aria-hidden />
          </div>
          <p className="text-sm text-slate-600">
            We sent a reset link to{' '}
            <span className="font-medium text-slate-900">{maskEmail(sentTo)}</span>. It expires in
            30 minutes.
          </p>
        </div>
        <div className="mt-6 space-y-3">
          <Link href="/login" className={buttonVariants({ size: 'lg', className: 'w-full' })}>
            Back to log in
          </Link>
          <Button
            variant="secondary"
            size="lg"
            className="w-full"
            onClick={resend}
            loading={resending}
            disabled={seconds > 0}
          >
            {seconds > 0 ? `Resend link in ${seconds}s` : 'Resend link'}
          </Button>
        </div>
        {demoLink && (
          <DemoHint>
            <a href={demoLink} className="break-all font-medium underline">
              Open reset link
            </a>
          </DemoHint>
        )}
      </AuthCard>
    );
  }

  return (
    <AuthCard
      stepKey="request"
      title="Reset your password"
      subtitle="Enter your email and we'll send you a link to set a new password"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          invalid={!!errors.email}
          aria-describedby="email-error"
          {...register('email')}
        />
        <FieldError id="email-error">{errors.email?.message}</FieldError>
        <Button type="submit" size="lg" className="mt-5 w-full" loading={isSubmitting}>
          Send reset link
        </Button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-500">
        Remembered it?{' '}
        <Link href="/login" className="font-medium text-accent hover:underline">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}
