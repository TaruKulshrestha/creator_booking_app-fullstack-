'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Tag, Trash2 } from 'lucide-react';
import { Button, EmptyState, Modal, Skeleton, Switch, toast } from '@/components/ui';
import { ModeIcon } from '@/components/bookings/parts';
import { useCallTypes } from '@/hooks/queries';
import { errorMessage } from '@/lib/api';
import { callTypesApi, qk, type CallTypeInput } from '@/lib/dashboard-api';
import { durationLabel, formatInr } from '@/lib/format';
import type { CallType } from '@/lib/types';
import { cn } from '@/lib/cn';
import { CallTypeFormModal } from './call-type-form';

export function CallTypesManager() {
  const qc = useQueryClient();
  const { data, isLoading } = useCallTypes();
  const [editing, setEditing] = useState<CallType | 'new' | null>(null);
  const [deleting, setDeleting] = useState<CallType | null>(null);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: qk.callTypes });
    void qc.invalidateQueries({ queryKey: qk.summary });
  };

  const toggle = useMutation({
    mutationFn: (c: CallType) => callTypesApi.update(c.id, { active: !c.active }),
    onMutate: async (c) => {
      await qc.cancelQueries({ queryKey: qk.callTypes });
      const prev = qc.getQueryData<CallType[]>(qk.callTypes);
      qc.setQueryData<CallType[]>(qk.callTypes, (list) =>
        list?.map((x) => (x.id === c.id ? { ...x, active: !c.active } : x)),
      );
      return prev;
    },
    onSuccess: (_r, c) =>
      toast.success(`${c.title} is now ${c.active ? 'hidden' : 'visible'} on your page`),
    onError: (err, _c, prev) => {
      qc.setQueryData(qk.callTypes, prev);
      toast.error(errorMessage(err));
    },
    onSettled: refresh,
  });

  const remove = useMutation({
    mutationFn: (c: CallType) => callTypesApi.remove(c.id),
    onSuccess: () => {
      toast.success('Call type deleted');
      setDeleting(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
    onSettled: refresh,
  });

  const save = async (values: CallTypeInput) => {
    if (editing && editing !== 'new') {
      await callTypesApi.update(editing.id, values);
      toast.success('Call type updated');
    } else {
      await callTypesApi.create(values);
      toast.success('Call type added');
    }
    setEditing(null);
    refresh();
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base text-slate-900">Call types</h2>
          <p className="mt-0.5 text-sm text-slate-500">What people can book on your page</p>
        </div>
        <Button onClick={() => setEditing('new')}>
          <Plus className="h-4 w-4" aria-hidden /> Add call type
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3 p-5" aria-busy="true">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : !data || data.length === 0 ? (
        <div className="p-5">
          <EmptyState
            icon={Tag}
            title="Add your first call type to start getting booked"
            description="For example a 30 minute strategy call for ₹1,500."
            action={
              <Button onClick={() => setEditing('new')}>
                <Plus className="h-4 w-4" aria-hidden /> Add call type
              </Button>
            }
          />
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
          {data.map((c) => (
            <li
              key={c.id}
              className={cn(
                'flex flex-col rounded-xl border border-slate-200 p-4 transition-opacity',
                !c.active && 'opacity-60',
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-base text-slate-900">{c.title}</h3>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                    <ModeIcon mode={c.mode} /> {c.mode === 'video' ? 'Video' : 'Voice'} ·{' '}
                    {durationLabel(c.durationMin)}
                  </p>
                </div>
                <p className="shrink-0 text-lg font-semibold text-slate-900">
                  {formatInr(c.priceInr, { free: true })}
                </p>
              </div>
              {c.description && (
                <p className="mt-2 line-clamp-2 text-sm text-slate-600">{c.description}</p>
              )}
              <div
                className="mt-auto flex items-center justify-between border-t border-slate-100 pt-3"
                style={{ marginTop: c.description ? undefined : '0.75rem' }}
              >
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <Switch
                    checked={c.active}
                    onCheckedChange={() => toggle.mutate(c)}
                    label={`${c.title} active`}
                  />
                  {c.active ? 'Active' : 'Hidden'}
                </label>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setEditing(c)}>
                    <Pencil className="h-4 w-4" aria-hidden /> Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                    onClick={() => setDeleting(c)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden /> Delete
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <CallTypeFormModal
          key={editing === 'new' ? 'new' : editing.id}
          open
          initial={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSubmit={save}
        />
      )}

      <Modal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        size="sm"
        title="Delete this call type?"
        description="Existing bookings are kept."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() => deleting && remove.mutate(deleting)}
            >
              Delete
            </Button>
          </>
        }
      />
    </div>
  );
}
