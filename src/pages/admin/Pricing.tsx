import { useMemo, useState } from 'react';
import { RotateCcw, Save, Undo2 } from 'lucide-react';
import { Button, Tabs } from '@/components/ui';
import { AdminHeader, Panel, SearchField } from '@/components/admin/kit';
import { usePageMeta } from '@/hooks';
import { useToast } from '@/context/ToastContext';
import { priceFields, savePrices, type PriceField, type PriceGroup, type PriceKind, type PriceOverrides } from '@/services/priceSettings';
import { cn, naira } from '@/utils';

const GROUPS: { value: PriceGroup; label: string; blurb: string }[] = [
  { value: 'rides', label: 'Rides', blurb: 'Fares for every motorcycle, keke and shuttle tier, and ride extras.' },
  { value: 'delivery', label: 'Delivery', blurb: 'Delivery fares, package size and speed multipliers, add-ons and card prices.' },
  { value: 'fees', label: 'Fees & surcharges', blurb: 'Booking fee, service charge, night and peak surcharges and cancellation — applied to rides and deliveries.' },
  { value: 'market', label: 'Marketplace', blurb: 'Product prices, minimum order and delivery fees for market orders.' },
  { value: 'interstate', label: 'Interstate', blurb: 'Partner fares for interstate trips.' },
];

/* Inputs hold text so admins can type freely; percent fields are shown as 0–100. */
const toInput = (kind: PriceKind, v: number | undefined) => (v === undefined ? '' : kind === 'percent' ? String(+(v * 100).toFixed(4)) : String(v));
function fromInput(kind: PriceKind, s: string): number | undefined | 'invalid' {
  const t = s.trim().replace(/[,₦\s]/g, '');
  if (t === '') return undefined;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0) return 'invalid';
  return kind === 'percent' ? n / 100 : n;
}
const show = (kind: PriceKind, v: number | undefined) =>
  v === undefined ? 'None' : kind === 'naira' ? naira(v) : kind === 'percent' ? `${+(v * 100).toFixed(2)}%` : kind === 'multiplier' ? `×${v}` : String(v);
const unit = (kind: PriceKind) => (kind === 'naira' ? '₦' : kind === 'percent' ? '%' : kind === 'multiplier' ? '×' : '');

const initialDraft = () => Object.fromEntries(priceFields.map((f) => [f.key, toInput(f.kind, f.get())])) as Record<string, string>;

export default function PricingPage() {
  usePageMeta('Prices');
  const toast = useToast();
  const [group, setGroup] = useState<PriceGroup>('rides');
  const [q, setQ] = useState('');
  const [draft, setDraft] = useState(initialDraft);
  const [saving, setSaving] = useState(false);

  const parsed = useMemo(() => Object.fromEntries(priceFields.map((f) => [f.key, fromInput(f.kind, draft[f.key] ?? '')])), [draft]);
  const invalid = (f: PriceField) => parsed[f.key] === 'invalid' || (parsed[f.key] === undefined && !f.optional);
  /** Differs from what is live now (unsaved edit). */
  const edited = (f: PriceField) => !invalid(f) && parsed[f.key] !== f.get();
  /** Differs from the built-in price (an admin override). */
  const overridden = (f: PriceField) => !invalid(f) && parsed[f.key] !== f.defaultValue;

  const editedCount = priceFields.filter(edited).length;
  const errorCount = priceFields.filter(invalid).length;
  const countBy = (g: PriceGroup, pred: (f: PriceField) => boolean) => priceFields.filter((f) => f.group === g && pred(f)).length;

  const sections = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const map = new Map<string, PriceField[]>();
    for (const f of priceFields) {
      if (f.group !== group) continue;
      if (needle && !`${f.section} ${f.label} ${f.hint ?? ''}`.toLowerCase().includes(needle)) continue;
      map.set(f.section, [...(map.get(f.section) ?? []), f]);
    }
    return [...map.entries()];
  }, [group, q]);

  const set = (key: string, value: string) => setDraft((d) => ({ ...d, [key]: value }));
  const resetToDefault = (f: PriceField) => set(f.key, toInput(f.kind, f.defaultValue));

  const save = async () => {
    if (errorCount) {
      toast({ title: 'Check the highlighted prices', body: `${errorCount} ${errorCount === 1 ? 'price is' : 'prices are'} blank or not a valid number.`, tone: 'error' });
      return;
    }
    const next: PriceOverrides = {};
    for (const f of priceFields) {
      const v = parsed[f.key] as number | undefined;
      if (v !== f.defaultValue) next[f.key] = v ?? null;
    }
    setSaving(true);
    const res = await savePrices(next);
    setSaving(false);
    if (!res.ok) {
      toast({ title: 'Prices not saved', body: res.error, tone: 'error' });
      return;
    }
    // The page tree remounts with the new prices (see routes/__root.tsx).
    toast({ title: 'Prices updated', body: 'Customers see the new prices the next time they open or return to the site.' });
  };

  const active = GROUPS.find((g) => g.value === group)!;

  return (
    <div className="pb-24">
      <AdminHeader
        eyebrow="Settings"
        title="Prices"
        description="Change fares, fees and product prices. New prices apply to new bookings and orders; existing ones keep the price they were placed at."
        actions={
          <>
            <Button variant="outline" size="sm" iconLeft={<Undo2 className="size-4" />} disabled={!editedCount || saving} onClick={() => setDraft(initialDraft())}>Discard changes</Button>
            <Button variant="brand" size="sm" iconLeft={<Save className="size-4" />} loading={saving} disabled={!editedCount} onClick={() => void save()}>
              Save {editedCount ? `${editedCount} change${editedCount === 1 ? '' : 's'}` : 'changes'}
            </Button>
          </>
        }
      />

      <Tabs
        tabs={GROUPS.map((g) => ({ value: g.value, label: g.label, ...(countBy(g.value, edited) ? { count: countBy(g.value, edited) } : {}) }))}
        value={group}
        onChange={(g) => {
          setGroup(g);
          setQ('');
        }}
      />

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-text-2">{active.blurb}</p>
        <SearchField value={q} onChange={setQ} placeholder={group === 'market' ? 'Search products…' : 'Search prices…'} className="sm:w-72" />
      </div>

      <div className="mt-5 space-y-5">
        {sections.length === 0 && <p className="rounded-2xl border border-dashed border-line px-4 py-10 text-center text-sm text-muted">Nothing matches “{q}”.</p>}
        {sections.map(([section, list]) => (
          <Panel key={section} title={section} bodyClassName="p-0">
            <ul className="divide-y divide-line">
              {list.map((f) => {
                const bad = invalid(f);
                const isEdited = edited(f);
                const isOverridden = overridden(f);
                const id = `price-${f.key}`;
                return (
                  <li key={f.key} className={cn('flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4 sm:px-5', isEdited && 'bg-brand-50/50')}>
                    <div className="min-w-0 flex-1">
                      <label htmlFor={id} className="block text-sm font-medium text-ink-900">{f.label}</label>
                      <p className="mt-0.5 text-xs text-muted">
                        {f.hint && <span>{f.hint} · </span>}
                        Default {show(f.kind, f.defaultValue)}
                        {isOverridden && <span className="ml-1.5 rounded-full bg-go-500/10 px-1.5 py-0.5 font-semibold text-go-700">Changed</span>}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className={cn('flex h-10 w-40 items-center rounded-xl border bg-white focus-within:ring-2 focus-within:ring-brand-400/40', bad ? 'border-crit' : 'border-line-strong')}>
                        {f.kind !== 'percent' && unit(f.kind) && <span className="pl-3 text-sm text-muted" aria-hidden>{unit(f.kind)}</span>}
                        <input
                          id={id}
                          inputMode="decimal"
                          value={draft[f.key] ?? ''}
                          onChange={(e) => set(f.key, e.target.value)}
                          placeholder={f.optional ? 'None' : undefined}
                          aria-invalid={bad || undefined}
                          className="h-full w-full min-w-0 bg-transparent px-2 text-right text-sm font-semibold text-ink-900 tabular-nums outline-none"
                        />
                        {f.kind === 'percent' && <span className="pr-3 text-sm text-muted" aria-hidden>%</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => resetToDefault(f)}
                        disabled={!isOverridden}
                        title="Reset to default"
                        aria-label={`Reset ${f.label} to default`}
                        className="grid size-9 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink-900 disabled:invisible"
                      >
                        <RotateCcw className="size-4" />
                      </button>
                    </div>
                    {bad && <p className="text-xs font-medium text-crit sm:hidden">Enter a valid number.</p>}
                  </li>
                );
              })}
            </ul>
          </Panel>
        ))}
      </div>

      {editedCount > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur lg:left-[272px]">
          <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <p className="text-sm text-text-2">
              <span className="font-semibold text-ink-900">{editedCount}</span> unsaved {editedCount === 1 ? 'change' : 'changes'}
              {errorCount > 0 && <span className="ml-2 font-medium text-crit">· {errorCount} to fix</span>}
            </p>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" disabled={saving} onClick={() => setDraft(initialDraft())}>Discard</Button>
              <Button variant="brand" size="sm" loading={saving} onClick={() => void save()}>Save changes</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
