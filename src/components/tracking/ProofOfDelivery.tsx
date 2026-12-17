import { useId, useState, type FormEvent } from 'react';
import { motion } from 'framer-motion';
import { CircleCheck, Lock, PackageCheck } from 'lucide-react';
import type { DeliveryBooking } from '@/types';
import { deliveryService } from '@/services/api';
import { Badge, Button, Input } from '@/components/ui';
import { useToast } from '@/context/ToastContext';
import { formatDateTime } from '@/utils';

const methodLabel = { code: 'Delivery code', photo: 'Photo evidence', signature: 'Recipient confirmation' } as const;

/** Handover confirmation: the recipient's 4-digit code is checked by the server. */
export function ProofOfDelivery({ delivery, stageIndex }: { delivery: DeliveryBooking; stageIndex: number }) {
  const toast = useToast();
  const codeId = useId();
  const [code, setCode] = useState('');
  const [receivedBy, setReceivedBy] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const cancelled = delivery.status === 'cancelled';
  const unlocked = stageIndex >= 1;

  if (delivery.proof) {
    const p = delivery.proof;
    return (
      <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="overflow-hidden rounded-2xl border border-emerald-200 bg-ok-bg/60">
        <div className="flex items-start gap-4 p-5">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-ok text-white shadow-[0_10px_24px_-10px_rgb(15_157_88/0.7)]"><PackageCheck className="size-6" aria-hidden /></span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-bold text-ink-900">Delivered &amp; confirmed</p>
            <p className="text-sm text-text-2">Confirmed {formatDateTime(p.at)}</p>
          </div>
          <Badge tone="ok" dot>Confirmed</Badge>
        </div>
        <dl className="grid gap-px border-t border-emerald-200 bg-emerald-200 text-sm sm:grid-cols-3">
          <div className="bg-white/80 p-4"><dt className="text-xs text-muted">Method</dt><dd className="mt-0.5 font-semibold text-ink-900">{methodLabel[p.method]}</dd></div>
          <div className="bg-white/80 p-4"><dt className="text-xs text-muted">Received by</dt><dd className="mt-0.5 font-semibold text-ink-900">{p.receivedBy || delivery.recipient.name}</dd></div>
          <div className="bg-white/80 p-4"><dt className="text-xs text-muted">Time</dt><dd className="mt-0.5 font-semibold text-ink-900">{formatDateTime(p.at)}</dd></div>
        </dl>
      </motion.div>
    );
  }

  if (cancelled) return <p className="rounded-2xl bg-surface-2 p-5 text-sm text-text-2">This delivery was cancelled, so no proof of delivery is required.</p>;

  if (delivery.stage === 'delivered') return <p className="rounded-2xl bg-ok-bg p-5 text-sm font-medium text-ok">Marked as delivered by our team.</p>;

  if (!unlocked) {
    return (
      <div className="flex items-start gap-4 rounded-2xl border border-dashed border-line-strong bg-surface-2/60 p-5">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-muted shadow-soft"><Lock className="size-5" aria-hidden /></span>
        <div>
          <p className="font-semibold text-ink-900">Available once a rider is assigned</p>
          <p className="mt-1 text-sm text-text-2">At handover, the recipient confirms with the 4-digit delivery code the sender shared with them.</p>
        </div>
      </div>
    );
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(undefined);
    if (!/^\d{4}$/.test(code.trim())) return setError('Enter the 4-digit delivery code.');
    setBusy(true);
    const res = await deliveryService.confirmDelivery(delivery.reference, code.trim(), receivedBy.trim() || undefined);
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setCode('');
    toast({ title: 'Delivery confirmed', body: `${delivery.reference} is marked as delivered.` });
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div>
        <label htmlFor={codeId} className="text-sm font-semibold text-text">4-digit delivery code</label>
        <p className="text-[13px] text-muted">The sender shared this code with the recipient when the delivery was booked. Only enter it once the package is in hand.</p>
        <input
          id={codeId}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={4}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
          placeholder="• • • •"
          aria-invalid={!!error || undefined}
          className="field-input mt-2 h-16 max-w-56 text-center font-mono text-3xl font-bold tracking-[0.6em]"
        />
      </div>
      <Input label="Received by" optional placeholder={delivery.recipient.name} value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} autoComplete="name" />
      {error && <p role="alert" className="rounded-xl bg-crit-bg px-3 py-2 text-sm font-medium text-crit">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="brand" loading={busy} iconLeft={<CircleCheck className="size-4" />}>Confirm delivery</Button>
        <span className="text-xs text-muted">Completes the delivery for everyone tracking it.</span>
      </div>
    </form>
  );
}
