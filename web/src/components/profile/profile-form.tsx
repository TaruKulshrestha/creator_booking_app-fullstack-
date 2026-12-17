'use client';

import { useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ImagePlus } from 'lucide-react';
import { Button, FieldError, Input, Label, Modal, Select, Textarea, toast } from '@/components/ui';
import { useAuth } from '@/components/auth/auth-provider';
import { ApiError, errorMessage } from '@/lib/api';
import { CATEGORIES } from '@/lib/constants';
import { profileApi } from '@/lib/profile-api';
import type { User } from '@/lib/types';
import { AvatarUploader, type AvatarUploaderHandle } from './avatar-uploader';
import { USERNAME_RE, UsernameField, useUsernameStatus } from './username-field';

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(50, 'Name must be 50 characters or less'),
  username: z
    .string()
    .min(1, 'Choose a username')
    .regex(USERNAME_RE, 'Use 3 to 20 lowercase letters, numbers or underscores'),
  bio: z.string().max(160, 'Bio must be 160 characters or less'),
  category: z
    .string()
    .refine((v) => (CATEGORIES as readonly string[]).includes(v), 'Choose a category'),
});
export type ProfileValues = z.infer<typeof schema>;

/**
 * Profile fields shared by onboarding and settings: avatar, full name, username (live check),
 * bio (160 chars) and category.
 */
export function ProfileForm({
  user,
  submitLabel,
  onSaved,
  promptForPhoto = false,
  footer,
}: {
  user: User;
  submitLabel: string;
  onSaved: (user: User) => void;
  /** Ask "Add a profile photo?" when submitting without one */
  promptForPhoto?: boolean;
  /** Extra buttons rendered before the submit button */
  footer?: React.ReactNode;
}) {
  const { setUser } = useAuth();
  const uploader = useRef<AvatarUploaderHandle>(null);
  const [photoPrompt, setPhotoPrompt] = useState(false);
  const [saving, setSaving] = useState(false);
  const [serverSuggestions, setServerSuggestions] = useState<string[]>([]);

  const {
    register,
    control,
    handleSubmit,
    setError,
    setFocus,
    clearErrors,
    formState: { errors },
  } = useForm<ProfileValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: user.name ?? '',
      username: user.username ?? '',
      bio: user.bio ?? '',
      category: user.category || '',
    },
  });
  const username = useWatch({ control, name: 'username' });
  const bio = useWatch({ control, name: 'bio' }) ?? '';
  const check = useUsernameStatus(username, user.username);

  const save = async (values: ProfileValues) => {
    setSaving(true);
    try {
      const { user: updated } = await profileApi.update({
        name: values.name.trim(),
        username: values.username,
        bio: values.bio.trim(),
        category: values.category,
      });
      setUser(updated);
      setServerSuggestions([]);
      onSaved(updated);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'USERNAME_TAKEN') {
        setError('username', { message: 'Username is taken' });
        setServerSuggestions((err.details?.suggestions as string[]) ?? []);
        setFocus('username');
      } else if (err instanceof ApiError && Object.keys(err.fields).length) {
        for (const [field, message] of Object.entries(err.fields)) {
          setError(field as keyof ProfileValues, { message });
        }
      } else {
        toast.error(errorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  };

  const onSubmit = (values: ProfileValues) => {
    if (check.status === 'taken') {
      setFocus('username');
      return;
    }
    if (promptForPhoto && !user.avatarUrl) {
      setPhotoPrompt(true);
      return;
    }
    void save(values);
  };

  const suggestions = check.suggestions.length ? check.suggestions : serverSuggestions;

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <AvatarUploader
          ref={uploader}
          user={user}
          onUploaded={(u) => {
            setUser(u);
            toast.success('Photo updated');
          }}
        />

        <div>
          <Label htmlFor="name">Full name</Label>
          <Input
            id="name"
            autoComplete="name"
            placeholder="Aanya Kapoor"
            maxLength={50}
            invalid={!!errors.name}
            aria-describedby="name-error"
            {...register('name')}
          />
          <FieldError id="name-error">{errors.name?.message}</FieldError>
        </div>

        <Controller
          control={control}
          name="username"
          render={({ field }) => (
            <UsernameField
              value={field.value}
              onChange={(v) => {
                field.onChange(v);
                clearErrors('username');
                setServerSuggestions([]);
              }}
              onBlur={field.onBlur}
              inputRef={field.ref}
              status={check.status}
              suggestions={suggestions}
              reason={check.reason}
              error={errors.username?.message}
            />
          )}
        />

        <div>
          <div className="mb-1.5 flex items-baseline justify-between">
            <Label htmlFor="bio" optional className="mb-0">
              Short bio
            </Label>
            <span
              className={bio.length > 160 ? 'text-xs text-red-600' : 'text-xs text-slate-400'}
              aria-live="polite"
            >
              {bio.length}/160
            </span>
          </div>
          <Textarea
            id="bio"
            rows={3}
            maxLength={160}
            placeholder="Fashion and lifestyle creator. I help brands tell honest stories."
            invalid={!!errors.bio}
            aria-describedby="bio-error"
            {...register('bio')}
          />
          <FieldError id="bio-error">{errors.bio?.message}</FieldError>
        </div>

        <div>
          <Label htmlFor="category">Category</Label>
          <Select
            id="category"
            invalid={!!errors.category}
            aria-describedby="category-error"
            {...register('category')}
          >
            <option value="" disabled>
              Select a category
            </option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <FieldError id="category-error">{errors.category?.message}</FieldError>
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          {footer}
          <Button
            type="submit"
            size="lg"
            loading={saving}
            disabled={check.status === 'checking'}
            className="sm:min-w-40"
          >
            {submitLabel}
          </Button>
        </div>
      </form>

      <Modal
        open={photoPrompt}
        onClose={() => setPhotoPrompt(false)}
        title="Add a profile photo?"
        description="Profiles with a photo get 3x more bookings."
        size="sm"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setPhotoPrompt(false);
                void handleSubmit(save)();
              }}
            >
              Skip for now
            </Button>
            <Button
              data-autofocus
              onClick={() => {
                setPhotoPrompt(false);
                uploader.current?.open();
              }}
            >
              <ImagePlus className="h-4 w-4" aria-hidden /> Add photo
            </Button>
          </>
        }
      />
    </>
  );
}
