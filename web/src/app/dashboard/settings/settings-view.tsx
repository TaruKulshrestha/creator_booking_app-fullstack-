'use client';

import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { LogOut, ShieldCheck, Smartphone } from 'lucide-react';
import { Button, Card, CardHeader, FieldError, Label, Modal, toast } from '@/components/ui';
import { useAuth, useUser } from '@/components/auth/auth-provider';
import { PageHeader } from '@/components/dashboard/page-header';
import { ProfileForm } from '@/components/profile/profile-form';
import { AccentPicker } from '@/components/profile/accent-picker';
import { PasswordChecklist, PasswordInput } from '@/components/auth/password-field';
import { ApiError, authApi, errorMessage } from '@/lib/api';
import { profileApi } from '@/lib/profile-api';
import { passwordPasses } from '@/lib/password';
import { formatPhone } from '@/lib/format';

function AccentCard() {
  const user = useUser();
  const { setUser } = useAuth();
  const [accent, setAccent] = useState(user.theme.accent);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const { user: u } = await profileApi.update({ theme: { accent } });
      setUser(u);
      toast.success('Accent colour updated');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Accent colour"
        description="Used for your public page header and buttons"
      />
      <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-5">
          <AccentPicker value={accent} onChange={setAccent} />
        </div>
        <div className="flex items-center gap-3">
          <span
            className="h-9 w-24 rounded-lg transition-colors"
            style={{ backgroundColor: accent }}
            aria-hidden
          />
          <Button onClick={save} loading={saving} disabled={accent === user.theme.accent}>
            Save colour
          </Button>
        </div>
      </div>
    </Card>
  );
}

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z.string().refine(passwordPasses, 'Password is too weak'),
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ['newPassword'],
    message: 'Choose a different password',
  });
type PasswordValues = z.infer<typeof passwordSchema>;

function PasswordCard() {
  const user = useUser();
  const { signIn } = useAuth();
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });
  const newPassword = useWatch({ control, name: 'newPassword' });

  if (!user.hasPassword) {
    return (
      <Card>
        <CardHeader title="Password" />
        <p className="flex items-center gap-2 p-5 text-sm text-slate-600">
          <Smartphone className="h-4 w-4 text-slate-500" aria-hidden />
          You sign in with a one-time code sent to{' '}
          {user.phone ? formatPhone(user.phone) : 'your phone'}. No password needed.
        </p>
      </Card>
    );
  }

  const onSubmit = async (v: PasswordValues) => {
    try {
      const session = await authApi.changePassword(v.currentPassword, v.newPassword);
      signIn(session);
      reset();
      toast.success('Password updated. Other devices were logged out.');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INCORRECT_PASSWORD')
        setError('currentPassword', { message: 'Current password is incorrect' });
      else if (err instanceof ApiError && err.code === 'WEAK_PASSWORD')
        setError('newPassword', { message: 'Password is too weak' });
      else toast.error(errorMessage(err));
    }
  };

  return (
    <Card>
      <CardHeader
        title="Change password"
        description="You'll stay signed in here; other devices will be logged out."
      />
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2"
      >
        <div>
          <Label htmlFor="current-password">Current password</Label>
          <PasswordInput
            id="current-password"
            autoComplete="current-password"
            invalid={!!errors.currentPassword}
            aria-describedby="cp-error"
            {...register('currentPassword')}
          />
          <FieldError id="cp-error">{errors.currentPassword?.message}</FieldError>
        </div>
        <div>
          <Label htmlFor="new-password">New password</Label>
          <PasswordInput
            id="new-password"
            autoComplete="new-password"
            invalid={!!errors.newPassword}
            aria-describedby="np-error np-rules"
            {...register('newPassword')}
          />
          <FieldError id="np-error">{errors.newPassword?.message}</FieldError>
          <PasswordChecklist password={newPassword} id="np-rules" />
        </div>
        <div className="md:col-span-2">
          <Button type="submit" loading={isSubmitting} disabled={!passwordPasses(newPassword)}>
            Update password
          </Button>
        </div>
      </form>
    </Card>
  );
}

function SessionsCard() {
  const { signOutEverywhere } = useAuth();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <Card>
      <CardHeader
        title="Sessions"
        description="Signed in on a shared or lost device? Log out everywhere."
      />
      <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <ShieldCheck className="h-4 w-4 text-slate-500" aria-hidden /> This logs you out here too.
        </p>
        <Button variant="danger" onClick={() => setConfirm(true)}>
          <LogOut className="h-4 w-4" aria-hidden /> Log out of all devices
        </Button>
      </div>
      <Modal
        open={confirm}
        onClose={() => setConfirm(false)}
        size="sm"
        title="Log out of all devices?"
        description="You'll need to log in again everywhere, including this browser."
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirm(false)} disabled={busy}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await signOutEverywhere();
                  toast.success('Logged out of all devices');
                } catch (err) {
                  toast.error(errorMessage(err));
                  setBusy(false);
                }
              }}
            >
              Log out everywhere
            </Button>
          </>
        }
      />
    </Card>
  );
}

export function SettingsView() {
  const user = useUser();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" subtitle="Manage your profile, page and account" />
      <div className="space-y-6">
        <Card>
          <CardHeader title="Profile" description="What brands and fans see on your page" />
          <div className="p-5 sm:p-6">
            <ProfileForm
              user={user}
              submitLabel="Save changes"
              onSaved={() => toast.success('Profile updated')}
            />
          </div>
        </Card>
        <AccentCard />
        <PasswordCard />
        <SessionsCard />
      </div>
    </div>
  );
}
