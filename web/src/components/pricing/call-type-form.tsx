'use client';

import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Phone, Video } from 'lucide-react';
import { Button, FieldError, Input, Label, Modal, Segmented, Textarea } from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api';
import type { CallTypeInput } from '@/lib/dashboard-api';
import type { CallType } from '@/lib/types';
import { cn } from '@/lib/cn';

const PRESETS = [15, 30, 45, 60];

const schema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Title must be at least 2 characters')
    .max(60, 'Title must be 60 characters or less'),
  description: z.string().trim().max(300, 'Description must be 300 characters or less'),
  durationMin: z
    .number({ error: 'Enter a duration in minutes' })
    .int('Use whole minutes')
    .min(5, 'Duration must be at least 5 minutes')
    .max(240, 'Duration must be 4 hours or less'),
  priceInr: z
    .number({ error: 'Enter a price (0 for a free call)' })
    .int('Use a whole number of rupees')
    .min(0, 'Price cannot be negative')
    .max(1_000_000, 'Price must be ₹10,00,000 or less'),
  mode: z.enum(['video', 'voice']),
});
type Values = z.infer<typeof schema>;

export function CallTypeFormModal({
  open,
  initial,
  onClose,
  onSubmit,
}: {
  open: boolean;
  /** Edit an existing call type; omit to create */
  initial?: CallType | null;
  onClose: () => void;
  onSubmit: (values: CallTypeInput) => Promise<unknown>;
}) {
  const [custom, setCustom] = useState(!!initial && !PRESETS.includes(initial.durationMin));
  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: initial
      ? {
          title: initial.title,
          description: initial.description,
          durationMin: initial.durationMin,
          priceInr: initial.priceInr,
          mode: initial.mode,
        }
      : { title: '', description: '', durationMin: 30, priceInr: 1500, mode: 'video' },
  });
  const duration = useWatch({ control, name: 'durationMin' });

  const submit = async (v: Values) => {
    try {
      await onSubmit({ ...v, active: initial?.active ?? true });
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fields).length) {
        for (const [k, m] of Object.entries(err.fields))
          setError(k as keyof Values, { message: m });
      } else {
        setError('root', { message: errorMessage(err) });
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!isSubmitting}
      size="lg"
      title={initial ? 'Edit call type' : 'Add call type'}
      description="What people can book, how long it lasts and what it costs."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" form="call-type-form" loading={isSubmitting}>
            {initial ? 'Save changes' : 'Add call type'}
          </Button>
        </>
      }
    >
      <form id="call-type-form" onSubmit={handleSubmit(submit)} noValidate className="space-y-5">
        <div>
          <Label htmlFor="ct-title">Title</Label>
          <Input
            id="ct-title"
            data-autofocus
            placeholder="1:1 Strategy call"
            maxLength={60}
            invalid={!!errors.title}
            aria-describedby="ct-title-error"
            {...register('title')}
          />
          <FieldError id="ct-title-error">{errors.title?.message}</FieldError>
        </div>
        <div>
          <Label htmlFor="ct-desc" optional>
            Description
          </Label>
          <Textarea
            id="ct-desc"
            rows={3}
            maxLength={300}
            placeholder="What will you cover on this call?"
            invalid={!!errors.description}
            {...register('description')}
          />
          <FieldError>{errors.description?.message}</FieldError>
        </div>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-slate-700">Duration</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Duration">
            {PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={!custom && duration === p}
                onClick={() => {
                  setCustom(false);
                  setValue('durationMin', p, { shouldValidate: true, shouldDirty: true });
                }}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
                  !custom && duration === p
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-50',
                )}
              >
                {p} min
              </button>
            ))}
            <button
              type="button"
              role="radio"
              aria-checked={custom}
              onClick={() => setCustom(true)}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors',
                custom
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50',
              )}
            >
              Custom
            </button>
          </div>
          {custom && (
            <div className="mt-3 w-40">
              <Label htmlFor="ct-duration" className="sr-only">
                Custom duration in minutes
              </Label>
              <Input
                id="ct-duration"
                type="number"
                inputMode="numeric"
                min={5}
                max={240}
                suffix={<span className="mr-1 text-sm text-slate-500">min</span>}
                invalid={!!errors.durationMin}
                {...register('durationMin', { valueAsNumber: true })}
              />
            </div>
          )}
          <FieldError>{errors.durationMin?.message}</FieldError>
        </fieldset>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <Label htmlFor="ct-price">Price</Label>
            <Input
              id="ct-price"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              prefix="₹"
              invalid={!!errors.priceInr}
              aria-describedby="ct-price-hint ct-price-error"
              {...register('priceInr', { valueAsNumber: true })}
            />
            <p id="ct-price-hint" className="mt-1.5 text-xs text-slate-500">
              Use 0 for a free call
            </p>
            <FieldError id="ct-price-error">{errors.priceInr?.message}</FieldError>
          </div>
          <div>
            <p className="mb-1.5 text-sm font-medium text-slate-700" id="ct-mode-label">
              Mode
            </p>
            <Controller
              control={control}
              name="mode"
              render={({ field }) => (
                <Segmented
                  ariaLabel="Call mode"
                  value={field.value}
                  onChange={field.onChange}
                  options={[
                    {
                      value: 'video',
                      label: (
                        <>
                          <Video className="h-4 w-4" aria-hidden /> Video
                        </>
                      ),
                    },
                    {
                      value: 'voice',
                      label: (
                        <>
                          <Phone className="h-4 w-4" aria-hidden /> Voice
                        </>
                      ),
                    },
                  ]}
                />
              )}
            />
          </div>
        </div>
        <FieldError>{errors.root?.message}</FieldError>
      </form>
    </Modal>
  );
}
