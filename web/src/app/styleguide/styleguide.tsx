'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CalendarX, Copy, MoreHorizontal, Pencil, Trash2, Video, Phone } from 'lucide-react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  Checkbox,
  DropdownMenu,
  EmptyState,
  FieldError,
  Input,
  Label,
  Logo,
  Modal,
  Popover,
  Segmented,
  Select,
  Skeleton,
  Switch,
  Tabs,
  Textarea,
  toast,
} from '@/components/ui';
import { formatInr, formatSlot } from '@/lib/format';

const schema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.email('Enter a valid email address'),
  category: z.string().min(1, 'Pick a category'),
  note: z.string().trim().min(20, 'Tell us a bit more (at least 20 characters)'),
});
type FormValues = z.infer<typeof schema>;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader title={title} />
      <div className="flex flex-wrap items-start gap-4 p-5">{children}</div>
    </Card>
  );
}

export function Styleguide() {
  const [tab, setTab] = useState<'requests' | 'upcoming' | 'past'>('requests');
  const [mode, setMode] = useState<'video' | 'voice'>('video');
  const [on, setOn] = useState(true);
  const [modal, setModal] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { category: '' } });

  const onSubmit = async (values: FormValues) => {
    await new Promise((r) => setTimeout(r, 800));
    toast.success(`Saved ${values.name}`);
  };

  const start = new Date();
  start.setMinutes(0, 0, 0);
  const end = new Date(start.getTime() + 30 * 60_000);

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
      <div className="flex items-center justify-between">
        <Logo />
        <Badge tone="accent">Design system</Badge>
      </div>

      <Section title="Buttons">
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger">Danger</Button>
        <Button variant="accent">Accent</Button>
        <Button loading>Saving</Button>
        <Button size="sm" variant="secondary">
          Small
        </Button>
        <Button size="icon" variant="ghost" aria-label="Copy link">
          <Copy className="h-4 w-4" />
        </Button>
      </Section>

      <Section title="Badges and avatars">
        <Badge>Neutral</Badge>
        <Badge tone="success">Confirmed</Badge>
        <Badge tone="warning">Requested</Badge>
        <Badge tone="danger">Declined</Badge>
        <Badge tone="dark">TODAY</Badge>
        <Avatar name="Kabir Singh" />
        <Avatar name="Priya Nair" size="lg" />
        <Avatar name="Meera Iyer" size="sm" />
      </Section>

      <Card>
        <CardHeader
          title="Form (React Hook Form + Zod)"
          description="Labels, inline errors, loading submit, Enter submits."
        />
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="grid gap-4 p-5 sm:grid-cols-2"
        >
          <div>
            <Label htmlFor="sg-name">Full name</Label>
            <Input
              id="sg-name"
              invalid={!!errors.name}
              aria-describedby="sg-name-err"
              {...register('name')}
            />
            <FieldError id="sg-name-err">{errors.name?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="sg-email">Email</Label>
            <Input
              id="sg-email"
              type="email"
              invalid={!!errors.email}
              aria-describedby="sg-email-err"
              {...register('email')}
            />
            <FieldError id="sg-email-err">{errors.email?.message}</FieldError>
          </div>
          <div>
            <Label htmlFor="sg-user">Username</Label>
            <Input id="sg-user" prefix="slotly.app/" placeholder="yourname" />
          </div>
          <div>
            <Label htmlFor="sg-cat">Category</Label>
            <Select id="sg-cat" invalid={!!errors.category} {...register('category')}>
              <option value="">Select…</option>
              <option>Content creator</option>
              <option>Coach</option>
              <option>Consultant</option>
            </Select>
            <FieldError>{errors.category?.message}</FieldError>
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="sg-note" optional>
              Note
            </Label>
            <Textarea id="sg-note" invalid={!!errors.note} {...register('note')} />
            <FieldError>{errors.note?.message}</FieldError>
          </div>
          <div className="flex items-center gap-6 sm:col-span-2">
            <Checkbox id="sg-check" label="Monday" defaultChecked />
            <div className="flex items-center gap-2 text-sm">
              <Switch checked={on} onCheckedChange={setOn} label="Active" /> Active
            </div>
            <Segmented
              ariaLabel="Call mode"
              value={mode}
              onChange={setMode}
              options={[
                {
                  value: 'video',
                  label: (
                    <>
                      <Video className="h-4 w-4" /> Video
                    </>
                  ),
                },
                {
                  value: 'voice',
                  label: (
                    <>
                      <Phone className="h-4 w-4" /> Voice
                    </>
                  ),
                },
              ]}
            />
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" loading={isSubmitting}>
              Save
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <Tabs
          className="px-5"
          ariaLabel="Bookings"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'requests', label: 'Requests', count: 3 },
            { value: 'upcoming', label: 'Upcoming', count: 4 },
            { value: 'past', label: 'Past' },
          ]}
        />
        <div className="p-5 text-sm text-slate-600" role="tabpanel">
          Selected tab: <strong>{tab}</strong> · Example slot: {formatSlot(start, end)} ·{' '}
          {formatInr(1500)}
        </div>
      </Card>

      <Section title="Overlays">
        <Button variant="secondary" onClick={() => setModal(true)}>
          Open modal
        </Button>
        <Popover
          trigger={(p) => (
            <Button variant="secondary" {...p}>
              Open popover
            </Button>
          )}
        >
          {(close) => (
            <div className="w-56 space-y-3 p-3">
              <p className="text-sm font-medium">Copy times to…</p>
              {['Tue', 'Wed', 'Thu'].map((d) => (
                <Checkbox key={d} id={`pp-${d}`} label={d} />
              ))}
              <Button size="sm" className="w-full" onClick={close}>
                Apply
              </Button>
            </div>
          )}
        </Popover>
        <DropdownMenu
          label="More actions"
          trigger={
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-50">
              <MoreHorizontal className="h-4 w-4" />
            </span>
          }
          items={[
            { label: 'Edit', icon: Pencil, onSelect: () => toast('Edit') },
            'separator',
            { label: 'Delete', icon: Trash2, danger: true, onSelect: () => toast.error('Deleted') },
          ]}
        />
        <Button variant="secondary" onClick={() => toast.success('Link copied')}>
          Toast
        </Button>
        <Button
          variant="secondary"
          onClick={() =>
            toast('Request declined. Priya will be notified.', {
              action: { label: 'Undo', onClick: () => {} },
              duration: 5000,
            })
          }
        >
          Toast with undo
        </Button>
      </Section>

      <Section title="Loading and empty">
        <div className="w-full space-y-2">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-16 w-full" />
        </div>
        <EmptyState
          className="w-full"
          icon={CalendarX}
          title="No upcoming calls"
          description="Accepted requests will show up here."
          action={<Button variant="secondary">Share booking link</Button>}
        />
      </Section>

      <Modal
        open={modal}
        onClose={() => setModal(false)}
        title="Decline Priya's request?"
        description="Let them know why. This is optional."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModal(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => setModal(false)}>
              Decline request
            </Button>
          </>
        }
      >
        <Label htmlFor="m-note" optional>
          Message to the guest
        </Label>
        <Textarea id="m-note" data-autofocus />
      </Modal>
    </main>
  );
}
