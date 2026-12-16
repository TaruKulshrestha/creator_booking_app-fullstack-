'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { LinkIcon, Loader2 } from 'lucide-react';
import { Button, FieldError, Label, buttonVariants, toast } from '@/components/ui';
import { AuthCard } from '@/components/auth/auth-card';
import { PasswordChecklist, PasswordInput } from '@/components/auth/password-field';
import { useAuth } from '@/components/auth/auth-provider';
import { homeFor } from '@/components/auth/guard';
import { ApiError, authApi, errorMessage } from '@/lib/api';
import { passwordPasses } from '@/lib/password';

const schema = z
  .object({
    password: z.string().refine(passwordPasses, 'Password is too weak'),
    confirm: z.string().min(1, 'Confirm your new password'),
  })
  .refine((v) => v.password === v.confirm, { path: ['confirm'], message: "Passwords don't match" });

function Expired() {
  return (
    <AuthCard stepKey="expired" title="This link has expired">
      <div className="flex flex-col items-center text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-slate-100">
          <LinkIcon className="h-7 w-7 text-slate-500" aria-hidden />
        </div>
        <p className="text-sm text-slate-600">
          Reset links work once and expire after 30 minutes. Request a new one to continue.
        </p>
      </div>
      <Link
        href="/forgot-password"
        className={buttonVariants({ size: 'lg', className: 'mt-6 w-full' })}
      >
        Request a new link
      </Link>
    </AuthCard>
  );
}

export function ResetPassword() {
  const token = useSearchParams().get('token') ?? '';
  const router = useRouter();
  const { signIn } = useAuth();

  const check = useQuery({
    queryKey: ['reset-token', token],
    queryFn: () => authApi.verifyResetToken(token),
    enabled: token.length > 0,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  const {
    register,
    handleSubmit,
    control,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { password: '', confirm: '' },
  });
  const password = useWatch({ control, name: 'password' });
  const valid = check.data?.valid === true;
  useEffect(() => {
    if (valid) setFocus('password');
  }, [valid, setFocus]);

  if (!token || check.isError || (check.data && !check.data.valid)) return <Expired />;
  if (check.isLoading) {
    return (
      <div className="flex justify-center py-16" role="status">
        <Loader2 className="h-6 w-6 animate-spin text-slate-400" aria-hidden />
        <span className="sr-only">Checking your link…</span>
      </div>
    );
  }

  const onSubmit = async (v: z.infer<typeof schema>) => {
    try {
      const session = await authApi.resetPassword(token, v.password);
      signIn(session);
      toast.success('Password updated. You are signed in.');
      router.replace(homeFor(session.user));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INVALID_TOKEN') {
        void check.refetch();
        return;
      }
      setError('password', {
        message:
          err instanceof ApiError && err.code === 'WEAK_PASSWORD'
            ? 'Password is too weak'
            : errorMessage(err),
      });
    }
  };

  return (
    <AuthCard
      stepKey="reset"
      title="Set a new password"
      subtitle="Choose a password you haven't used here before"
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Label htmlFor="new-password">New password</Label>
        <PasswordInput
          id="new-password"
          autoComplete="new-password"
          invalid={!!errors.password}
          aria-describedby="new-password-error password-rules"
          {...register('password')}
        />
        <FieldError id="new-password-error">{errors.password?.message}</FieldError>
        <PasswordChecklist password={password} id="password-rules" />

        <Label htmlFor="confirm-password" className="mt-5">
          Confirm password
        </Label>
        <PasswordInput
          id="confirm-password"
          autoComplete="new-password"
          invalid={!!errors.confirm}
          aria-describedby="confirm-error"
          {...register('confirm')}
        />
        <FieldError id="confirm-error">{errors.confirm?.message}</FieldError>

        <Button
          type="submit"
          size="lg"
          className="mt-6 w-full"
          loading={isSubmitting}
          disabled={!passwordPasses(password)}
        >
          Update password
        </Button>
      </form>
    </AuthCard>
  );
}
