'use client';

import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { FieldError, Input, Label } from '@/components/ui';
import { useDebounced } from '@/hooks/use-debounced';
import { DISPLAY_HOST } from '@/lib/constants';
import { profileApi } from '@/lib/profile-api';

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

export type UsernameStatus = 'idle' | 'checking' | 'available' | 'taken' | 'invalid';

/** Debounced (400 ms) live availability check. The caller's own username counts as available. */
export function useUsernameStatus(value: string, current?: string | null) {
  const debounced = useDebounced(value, 400);
  const formatOk = USERNAME_RE.test(debounced);
  const isOwn = !!current && debounced === current;
  const query = useQuery({
    queryKey: ['username-available', debounced],
    queryFn: ({ signal }) => profileApi.checkUsername(debounced, signal),
    enabled: formatOk && !isOwn,
    staleTime: 10_000,
    retry: false,
  });

  let status: UsernameStatus = 'idle';
  if (!value) status = 'idle';
  else if (!USERNAME_RE.test(value)) status = 'invalid';
  else if (value === current) status = 'available';
  else if (value !== debounced || query.isFetching) status = 'checking';
  else if (query.data) status = query.data.available ? 'available' : 'taken';

  return {
    status,
    suggestions: status === 'taken' ? (query.data?.suggestions ?? []) : [],
    reason: query.data?.reason,
  };
}

export function UsernameField({
  value,
  onChange,
  onBlur,
  status,
  suggestions,
  reason,
  error,
  inputRef,
}: {
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  status: UsernameStatus;
  suggestions: string[];
  reason?: string;
  /** Error from validation or the server */
  error?: string;
  inputRef?: React.Ref<HTMLInputElement>;
}) {
  const showTaken = status === 'taken' && !error;
  const message =
    error ??
    (showTaken
      ? reason === 'reserved'
        ? 'This username is reserved'
        : 'Username is taken'
      : undefined);

  return (
    <div>
      <Label htmlFor="username">Username</Label>
      <Input
        id="username"
        ref={inputRef}
        prefix={`${DISPLAY_HOST}/`}
        value={value}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={20}
        placeholder="yourname"
        invalid={!!message}
        aria-describedby="username-status username-error"
        onBlur={onBlur}
        onChange={(e) => onChange(e.target.value.toLowerCase().replace(/\s+/g, ''))}
        suffix={
          status === 'checking' ? (
            <Loader2 className="mr-1 h-4 w-4 animate-spin text-slate-400" aria-hidden />
          ) : status === 'available' && !error ? (
            <CheckCircle2 className="mr-1 h-4 w-4 text-emerald-600" aria-hidden />
          ) : message ? (
            <XCircle className="mr-1 h-4 w-4 text-red-500" aria-hidden />
          ) : null
        }
      />
      <div id="username-status" aria-live="polite" className="text-sm">
        {status === 'checking' && <p className="mt-1.5 text-slate-500">Checking…</p>}
        {status === 'available' && !error && (
          <p className="mt-1.5 font-medium text-emerald-700">Available</p>
        )}
        {status === 'idle' && !error && (
          <p className="mt-1.5 text-slate-500">
            Lowercase letters, numbers and underscores. 3 to 20 characters.
          </p>
        )}
      </div>
      <FieldError id="username-error">{message}</FieldError>
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-500">Try:</span>
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChange(s)}
              className="rounded-full border border-slate-200 px-2.5 py-0.5 font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-50"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
