'use client';

import { useState } from 'react';
import { Button, FieldError, Label, Modal, Textarea } from '@/components/ui';
import type { Booking, DeclineReason } from '@/lib/types';
import { cn } from '@/lib/cn';
import { DECLINE_REASONS } from './parts';

export function DeclineModal({
  booking,
  onClose,
  onConfirm,
}: {
  booking: Booking | null;
  onClose: () => void;
  onConfirm: (reason: DeclineReason, note: string) => void;
}) {
  const [reason, setReason] = useState<DeclineReason>('not_available');
  const [note, setNote] = useState('');
  const first = booking?.guest.name.split(' ')[0] ?? '';

  const close = () => {
    setReason('not_available');
    setNote('');
    onClose();
  };

  return (
    <Modal
      open={!!booking}
      onClose={close}
      title={`Decline ${first}'s request?`}
      description="Let them know why. They'll get an email."
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              onConfirm(reason, note.trim());
              setReason('not_available');
              setNote('');
            }}
          >
            Decline request
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm(reason, note.trim());
        }}
      >
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">Reason</legend>
          <div className="space-y-2">
            {DECLINE_REASONS.map((r, i) => (
              <label
                key={r.value}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors',
                  reason === r.value
                    ? 'border-slate-900 bg-slate-50'
                    : 'border-slate-200 hover:bg-slate-50',
                )}
              >
                <input
                  type="radio"
                  name="decline-reason"
                  value={r.value}
                  checked={reason === r.value}
                  onChange={() => setReason(r.value)}
                  className="h-4 w-4 accent-slate-900"
                  data-autofocus={i === 0 ? '' : undefined}
                />
                {r.label}
              </label>
            ))}
          </div>
        </fieldset>
        <Label htmlFor="decline-note" optional className="mt-4">
          Message to {first}
        </Label>
        <Textarea
          id="decline-note"
          rows={3}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Thanks for reaching out! …"
        />
      </form>
    </Modal>
  );
}

export function CancelModal({
  booking,
  onClose,
  onConfirm,
}: {
  booking: Booking | null;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const first = booking?.guest.name.split(' ')[0] ?? '';

  const close = () => {
    setReason('');
    setError('');
    onClose();
  };
  const submit = () => {
    if (!reason.trim()) {
      setError('Add a reason so the guest knows what happened');
      return;
    }
    onConfirm(reason.trim());
    setReason('');
    setError('');
  };

  return (
    <Modal
      open={!!booking}
      onClose={close}
      title={`Cancel your call with ${first}?`}
      description="The guest will be notified by email. This can't be undone."
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Keep call
          </Button>
          <Button variant="danger" onClick={submit}>
            Cancel call
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Label htmlFor="cancel-reason">Reason</Label>
        <Textarea
          id="cancel-reason"
          rows={3}
          maxLength={500}
          value={reason}
          invalid={!!error}
          aria-describedby="cancel-error"
          data-autofocus
          onChange={(e) => {
            setReason(e.target.value);
            if (error) setError('');
          }}
          placeholder="Something came up and I can't make it. Please book another slot."
        />
        <FieldError id="cancel-error">{error}</FieldError>
      </form>
    </Modal>
  );
}
