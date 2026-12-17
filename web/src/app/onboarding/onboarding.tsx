'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ExternalLink, LogOut } from 'lucide-react';
import { Button, Logo, toast } from '@/components/ui';
import { useAuth, useUser } from '@/components/auth/auth-provider';
import { ProfileForm } from '@/components/profile/profile-form';
import { PagePreview } from '@/components/profile/page-preview';
import { AccentPicker } from '@/components/profile/accent-picker';
import { CopyButton } from '@/components/profile/copy-button';
import { DISPLAY_HOST, publicPageUrl } from '@/lib/constants';
import { profileApi } from '@/lib/profile-api';
import { errorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';

function Progress({ step }: { step: 1 | 2 }) {
  return (
    <div className="w-full max-w-xs">
      <p className="text-sm font-medium text-slate-500">Step {step} of 2</p>
      <div className="mt-2 grid grid-cols-2 gap-1.5" aria-hidden>
        <span className="h-1.5 rounded-full bg-slate-900" />
        <span
          className={cn(
            'h-1.5 rounded-full transition-colors',
            step === 2 ? 'bg-slate-900' : 'bg-slate-200',
          )}
        />
      </div>
    </div>
  );
}

export function Onboarding() {
  const user = useUser();
  const { signOut, setUser } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState<1 | 2>(user.username && user.name ? 2 : 1);
  const [accent, setAccent] = useState(user.theme.accent);
  const [finishing, setFinishing] = useState(false);

  const finish = async () => {
    setFinishing(true);
    try {
      if (accent !== user.theme.accent) await profileApi.update({ theme: { accent } });
      const { user: done } = await profileApi.completeOnboarding();
      toast.success('Your page is live!');
      setUser(done);
      router.replace('/dashboard');
    } catch (err) {
      toast.error(errorMessage(err));
      setFinishing(false);
    }
  };

  return (
    <div className="min-h-dvh bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <Button variant="ghost" size="sm" onClick={() => void signOut()}>
            <LogOut className="h-4 w-4" aria-hidden /> Log out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <Progress step={step} />

        {step === 1 ? (
          <section key="profile" className="mt-6 max-w-xl animate-step-in">
            <h1 className="text-2xl text-slate-900 sm:text-3xl">Complete your profile</h1>
            <p className="mt-1.5 text-slate-500">This is what brands and fans will see</p>
            <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
              <ProfileForm
                user={user}
                submitLabel="Continue"
                promptForPhoto
                onSaved={() => setStep(2)}
              />
            </div>
          </section>
        ) : (
          <section key="website" className="mt-6 animate-step-in">
            <h1 className="text-2xl text-slate-900 sm:text-3xl">Here&apos;s your website</h1>
            <p className="mt-1.5 text-slate-500">
              Pick a colour that feels like you. You can change it any time.
            </p>

            <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
              <PagePreview
                name={user.name}
                username={user.username ?? ''}
                bio={user.bio}
                category={user.category}
                avatarUrl={user.avatarUrl}
                accent={accent}
              />

              <aside className="h-fit space-y-6 rounded-2xl border border-slate-200 bg-white p-6 lg:sticky lg:top-6">
                <div>
                  <h2 className="text-base text-slate-900">Customize</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Accent colour for your page header and buttons
                  </p>
                  <div className="mt-4">
                    <AccentPicker value={accent} onChange={setAccent} />
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-6">
                  <h2 className="text-base text-slate-900">Your link</h2>
                  <div className="mt-3 flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700">
                      {DISPLAY_HOST}/{user.username}
                    </span>
                    <CopyButton
                      text={publicPageUrl(user.username ?? '')}
                      iconOnly
                      label="Copy page link"
                    />
                  </div>
                  <a
                    href={`/${user.username}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
                  >
                    Open in a new tab <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </a>
                </div>

                <div className="flex gap-2 border-t border-slate-100 pt-6">
                  <Button
                    variant="secondary"
                    size="lg"
                    onClick={() => setStep(1)}
                    disabled={finishing}
                  >
                    <ArrowLeft className="h-4 w-4" aria-hidden /> Back
                  </Button>
                  <Button size="lg" className="flex-1" onClick={finish} loading={finishing}>
                    Finish setup
                  </Button>
                </div>
              </aside>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
