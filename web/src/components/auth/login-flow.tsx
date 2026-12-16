'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Mail, Smartphone } from 'lucide-react';
import { Button, FieldError, Input, Label, Select, toast } from '@/components/ui';
import { ApiError, authApi, errorMessage } from '@/lib/api';
import { passwordPasses } from '@/lib/password';
import { COUNTRIES, isValidNational, toE164 } from '@/lib/phone';
import { formatPhone } from '@/lib/format';
import { useCountdown } from '@/hooks/use-countdown';
import { useAuth } from './auth-provider';
import { AuthCard, IdentityRow } from './auth-card';
import { DemoHint } from './demo-hint';
import { PasswordChecklist, PasswordInput } from './password-field';
import { OtpInput } from './otp-input';

type Step = 'method' | 'email' | 'password' | 'create' | 'phone' | 'otp';

export function LoginFlow() {
  const [step, setStep] = useState<Step>('method');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [countryCode, setCountryCode] = useState('IN');
  const [national, setNational] = useState('');
  const [otpInfo, setOtpInfo] = useState<{ demoCode?: string; resendInSec: number }>({
    resendInSec: 30,
  });

  switch (step) {
    case 'method':
      return <MethodStep onEmail={() => setStep('email')} onPhone={() => setStep('phone')} />;
    case 'email':
      return (
        <EmailStep
          defaultEmail={email}
          onBack={() => setStep('method')}
          onNext={(value, exists) => {
            setEmail(value);
            setStep(exists ? 'password' : 'create');
          }}
        />
      );
    case 'password':
      return <PasswordStep email={email} onBack={() => setStep('email')} />;
    case 'create':
      return (
        <CreatePasswordStep
          email={email}
          onBack={() => setStep('email')}
          onExists={() => setStep('password')}
        />
      );
    case 'phone':
      return (
        <PhoneStep
          defaultCountry={countryCode}
          defaultNumber={national}
          onBack={() => setStep('method')}
          onSent={(e164, country, number, info) => {
            setPhone(e164);
            setCountryCode(country);
            setNational(number);
            setOtpInfo(info);
            setStep('otp');
          }}
        />
      );
    case 'otp':
      return <OtpStep phone={phone} initial={otpInfo} onBack={() => setStep('phone')} />;
  }
}

/* ---------------- Step A: method ---------------- */

function MethodStep({ onEmail, onPhone }: { onEmail: () => void; onPhone: () => void }) {
  return (
    <AuthCard
      stepKey="method"
      title="Welcome to Slotly"
      subtitle="Log in or create an account to continue"
    >
      <div className="space-y-3">
        <Button variant="secondary" size="lg" className="w-full" onClick={onEmail} data-autofocus>
          <Mail className="h-5 w-5" aria-hidden /> Continue with Email
        </Button>
        <Button variant="secondary" size="lg" className="w-full" onClick={onPhone}>
          <Smartphone className="h-5 w-5" aria-hidden /> Continue with Phone
        </Button>
      </div>
      <p className="mt-6 text-center text-xs leading-relaxed text-slate-500">
        By continuing you agree to our{' '}
        <Link href="/terms" className="underline hover:text-slate-800">
          Terms
        </Link>{' '}
        and{' '}
        <Link href="/privacy" className="underline hover:text-slate-800">
          Privacy Policy
        </Link>
      </p>
    </AuthCard>
  );
}

/* ---------------- Step B: email ---------------- */

const emailSchema = z.object({
  email: z.string().trim().pipe(z.email('Enter a valid email address')),
});

function EmailStep({
  defaultEmail,
  onBack,
  onNext,
}: {
  defaultEmail: string;
  onBack: () => void;
  onNext: (email: string, exists: boolean) => void;
}) {
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof emailSchema>>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: defaultEmail },
  });
  useEffect(() => setFocus('email'), [setFocus]);

  const onSubmit = async ({ email }: { email: string }) => {
    try {
      const value = email.trim().toLowerCase();
      const { exists } = await authApi.checkEmail(value);
      onNext(value, exists);
    } catch (err) {
      setError('email', { message: errorMessage(err) });
    }
  };

  return (
    <AuthCard
      stepKey="email"
      title="Continue with email"
      subtitle="We'll check if you already have an account"
      onBack={onBack}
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
          Continue
        </Button>
      </form>
    </AuthCard>
  );
}

/* ---------------- Step C1: existing account ---------------- */

const passwordSchema = z.object({ password: z.string().min(1, 'Enter your password') });

function PasswordStep({ email, onBack }: { email: string; onBack: () => void }) {
  const { signIn } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof passwordSchema>>({ resolver: zodResolver(passwordSchema) });
  useEffect(() => setFocus('password'), [setFocus]);

  const onSubmit = async ({ password }: { password: string }) => {
    try {
      signIn(await authApi.login(email, password));
    } catch (err) {
      const message =
        err instanceof ApiError && err.status === 429
          ? 'Too many attempts, try again later'
          : err instanceof ApiError && err.code === 'INCORRECT_PASSWORD'
            ? 'Incorrect password. Try again or reset it.'
            : errorMessage(err);
      setError('password', { message });
      setFocus('password');
    }
  };

  return (
    <AuthCard
      stepKey="password"
      title="Welcome back"
      subtitle="Enter your password to log in"
      onBack={onBack}
    >
      <IdentityRow value={email} onEdit={onBack} />
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="mb-1.5 flex items-center justify-between">
          <Label htmlFor="password" className="mb-0">
            Password
          </Label>
          <Link
            href={`/forgot-password?email=${encodeURIComponent(email)}`}
            className="text-sm font-medium text-accent hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <PasswordInput
          id="password"
          autoComplete="current-password"
          invalid={!!errors.password}
          aria-describedby="password-error"
          {...register('password')}
        />
        <FieldError id="password-error">{errors.password?.message}</FieldError>
        <Button type="submit" size="lg" className="mt-5 w-full" loading={isSubmitting}>
          Log in
        </Button>
      </form>
    </AuthCard>
  );
}

/* ---------------- Step C2: new account ---------------- */

const createSchema = z.object({
  password: z.string().refine(passwordPasses, 'Password is too weak'),
});

function CreatePasswordStep({
  email,
  onBack,
  onExists,
}: {
  email: string;
  onBack: () => void;
  onExists: () => void;
}) {
  const { signIn } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    control,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof createSchema>>({
    resolver: zodResolver(createSchema),
    defaultValues: { password: '' },
  });
  useEffect(() => setFocus('password'), [setFocus]);
  const password = useWatch({ control, name: 'password' });

  const onSubmit = async ({ password }: { password: string }) => {
    try {
      signIn(await authApi.register(email, password));
      toast.success('Account created');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'EMAIL_TAKEN') {
        toast('You already have an account. Log in instead.');
        onExists();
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
      stepKey="create"
      title="Create your account"
      subtitle="Choose a password to get started"
      onBack={onBack}
    >
      <IdentityRow value={email} onEdit={onBack} />
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Label htmlFor="new-password">Create password</Label>
        <PasswordInput
          id="new-password"
          autoComplete="new-password"
          invalid={!!errors.password}
          aria-describedby="new-password-error password-rules"
          {...register('password')}
        />
        <FieldError id="new-password-error">{errors.password?.message}</FieldError>
        <PasswordChecklist password={password} id="password-rules" />
        <Button
          type="submit"
          size="lg"
          className="mt-6 w-full"
          loading={isSubmitting}
          disabled={!passwordPasses(password)}
        >
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}

/* ---------------- Step D: phone ---------------- */

const phoneFormSchema = z
  .object({ country: z.string(), number: z.string() })
  .superRefine((v, ctx) => {
    const country = COUNTRIES.find((c) => c.code === v.country) ?? COUNTRIES[0];
    if (!isValidNational(country, v.number.replace(/\D/g, ''))) {
      ctx.addIssue({ code: 'custom', path: ['number'], message: 'Enter a valid phone number' });
    }
  });

function PhoneStep({
  defaultCountry,
  defaultNumber,
  onBack,
  onSent,
}: {
  defaultCountry: string;
  defaultNumber: string;
  onBack: () => void;
  onSent: (
    e164: string,
    country: string,
    number: string,
    info: { demoCode?: string; resendInSec: number },
  ) => void;
}) {
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof phoneFormSchema>>({
    resolver: zodResolver(phoneFormSchema),
    defaultValues: { country: defaultCountry, number: defaultNumber },
  });
  useEffect(() => setFocus('number'), [setFocus]);

  const onSubmit = async (v: z.infer<typeof phoneFormSchema>) => {
    const country = COUNTRIES.find((c) => c.code === v.country) ?? COUNTRIES[0];
    const digits = v.number.replace(/\D/g, '');
    const e164 = toE164(country, digits);
    try {
      const res = await authApi.sendOtp(e164);
      onSent(e164, country.code, digits, {
        demoCode: res.demoCode,
        resendInSec: res.resendInSec ?? 30,
      });
    } catch (err) {
      if (err instanceof ApiError && err.code === 'OTP_COOLDOWN') {
        // A code was just sent to this number: continue to the code step with the remaining wait
        onSent(e164, country.code, digits, {
          resendInSec: Number(err.details?.retryAfterSec ?? 30),
        });
        toast('We already sent you a code. Check your messages.');
        return;
      }
      setError('number', { message: errorMessage(err) });
    }
  };

  return (
    <AuthCard
      stepKey="phone"
      title="Continue with phone"
      subtitle="We'll text you a 6 digit code"
      onBack={onBack}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <Label htmlFor="phone">Phone number</Label>
        <div className="flex gap-2">
          <div className="w-32 shrink-0">
            <Select aria-label="Country code" {...register('country')}>
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.dial}
                </option>
              ))}
            </Select>
          </div>
          <Input
            id="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="98765 43210"
            invalid={!!errors.number}
            aria-describedby="phone-error"
            {...register('number')}
          />
        </div>
        <FieldError id="phone-error">{errors.number?.message}</FieldError>
        <Button type="submit" size="lg" className="mt-5 w-full" loading={isSubmitting}>
          Send code
        </Button>
      </form>
    </AuthCard>
  );
}

/* ---------------- Step E: OTP ---------------- */

const EMPTY = ['', '', '', '', '', ''];

function OtpStep({
  phone,
  initial,
  onBack,
}: {
  phone: string;
  initial: { demoCode?: string; resendInSec: number };
  onBack: () => void;
}) {
  const { signIn } = useAuth();
  const [digits, setDigits] = useState<string[]>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [shake, setShake] = useState(0);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [demoCode, setDemoCode] = useState(initial.demoCode);
  const { seconds, start } = useCountdown(initial.resendInSec);

  const verify = async (code: string) => {
    if (verifying || expired || code.length !== 6) return;
    setVerifying(true);
    setError(null);
    try {
      const session = await authApi.verifyOtp(phone, code);
      signIn(session);
      toast.success(session.isNew ? 'Account created' : 'Welcome back');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CODE_EXPIRED') {
        setExpired(true);
        setError('Code expired, request a new one');
      } else {
        setError(errorMessage(err));
      }
      setDigits(EMPTY);
      setShake((n) => n + 1);
    } finally {
      setVerifying(false);
    }
  };

  const resend = async () => {
    setResending(true);
    try {
      const res = await authApi.sendOtp(phone);
      setDemoCode(res.demoCode);
      setExpired(false);
      setError(null);
      setDigits(EMPTY);
      setShake((n) => n + 1);
      start(res.resendInSec ?? 30);
      toast.success('New code sent');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'OTP_COOLDOWN')
        start(Number(err.details?.retryAfterSec ?? 30));
      toast.error(errorMessage(err));
    } finally {
      setResending(false);
    }
  };

  const complete = digits.every((d) => d !== '');

  return (
    <AuthCard
      stepKey="otp"
      title="Enter the 6 digit code"
      subtitle={
        <>
          Sent to <span className="font-medium text-slate-800">{formatPhone(phone)}</span>{' '}
          <button
            type="button"
            onClick={onBack}
            className="font-medium text-accent hover:underline"
          >
            Edit
          </button>
        </>
      }
      onBack={onBack}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void verify(digits.join(''));
        }}
        noValidate
      >
        <OtpInput
          value={digits}
          onChange={(d) => {
            setDigits(d);
            if (error && !expired) setError(null);
          }}
          onComplete={(code) => void verify(code)}
          invalid={!!error}
          disabled={verifying || expired}
          shake={shake}
          describedBy="otp-error"
        />
        <FieldError id="otp-error">{error}</FieldError>
        <Button
          type="submit"
          size="lg"
          className="mt-5 w-full"
          loading={verifying}
          disabled={!complete || expired}
        >
          Verify
        </Button>
      </form>
      <div className="mt-4 text-center text-sm text-slate-500">
        Didn&apos;t get it?{' '}
        {seconds > 0 ? (
          <span aria-live="polite">Resend code in {seconds}s</span>
        ) : (
          <button
            type="button"
            onClick={resend}
            disabled={resending}
            className="font-medium text-accent hover:underline disabled:opacity-50"
          >
            {resending ? 'Sending…' : 'Resend code'}
          </button>
        )}
      </div>
      {demoCode && (
        <DemoHint>
          Your code is <span className="font-mono font-semibold tracking-widest">{demoCode}</span>
        </DemoHint>
      )}
    </AuthCard>
  );
}
