import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Ban, Check, ExternalLink, MapPin, MessageCircle, Phone, Search, ShoppingBasket, Undo2 } from 'lucide-react';
import type { MarketOrder, MarketOrderStatus } from '@/types';
import { Avatar, Button, ExternalButton, Modal, StatusBadge } from '@/components/ui';
import { AdminHeader, ChipGroup, DrawerSection, Kv, SearchField } from '@/components/admin/kit';
import { customerWhatsapp, telHref } from '@/components/admin/data';
import { useToast } from '@/context/ToastContext';
import { findArea, DEFAULT_CITY } from '@/config/locations';
import { lastEvent, marketStageIndex, marketStages, marketStatusLabel } from '@/data/market';
import { useMarketOrders } from '@/hooks/useMarket';
import { useMediaQuery, usePageMeta } from '@/hooks';
import { marketService } from '@/services/marketService';
import { cn, formatDateTime, naira, timeAgo } from '@/utils';

type Filter = 'all' | 'active' | MarketOrderStatus;
const STATUSES: MarketOrderStatus[] = ['placed', 'confirmed', 'paid', 'packing', 'out_for_delivery', 'delivered', 'cancelled'];
const isActive = (o: MarketOrder) => o.status !== 'delivered' && o.status !== 'cancelled';
const areaName = (id: string) => findArea(DEFAULT_CITY, id)?.name ?? id;

/** Message pre-filled for the customer on WhatsApp after a status change. */
const customerMessage = (o: MarketOrder, status: MarketOrderStatus, note?: string) => {
  const stage = marketStages.find((s) => s.key === status);
  const base = status === 'cancelled' ? 'Your order has been cancelled.' : stage?.customer ?? '';
  const pay = status === 'confirmed' ? `\nAmount to pay: ${naira(o.total)}` : '';
  return `Hello ${o.customer.name.split(' ')[0]}, update on your DoorstepGo market order ${o.reference}:\n\n${marketStatusLabel(status)} — ${base}${pay}${note ? `\n\n${note}` : ''}\n\nTrack it: ${window.location.origin}/marketplace/track/${o.reference}`;
};

export default function MarketOrdersPage() {
  usePageMeta('Marketplace orders');
  const orders = useMarketOrders();
  const toast = useToast();
  const wide = useMediaQuery('(min-width: 1024px)');
  const [filter, setFilter] = useState<Filter>('active');
  const [q, setQ] = useState('');
  const [selId, setSelId] = useState<string | null>(null);

  const sorted = useMemo(() => [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [orders]);
  const term = q.trim().toLowerCase();
  const list = sorted.filter((o) =>
    (filter === 'all' || (filter === 'active' ? isActive(o) : o.status === filter)) &&
    (!term || [o.reference, o.customer.name, o.customer.phone, o.customer.address].join(' ').toLowerCase().includes(term)),
  );
  useEffect(() => {
    if (wide && !selId && list[0]) setSelId(list[0].id);
  }, [wide, selId, list]);
  const sel = orders.find((o) => o.id === selId) ?? null;

  const count = (s: MarketOrderStatus) => orders.filter((o) => o.status === s).length;
  const today = new Date().toDateString();
  const revenue = orders.filter((o) => o.paid && o.status !== 'cancelled').reduce((s, o) => s + o.total, 0);
  const deliveredToday = orders.filter((o) => o.status === 'delivered' && new Date(lastEvent(o).at).toDateString() === today).length;

  const showList = wide || !sel;
  const showDetail = wide || !!sel;

  return (
    <div className="mx-auto max-w-[1440px]">
      <AdminHeader
        eyebrow="Marketplace"
        title="Market orders"
        description="Grocery orders from the marketplace. Confirm prices, record payment, and move each order along until it’s delivered. Customers see every update on their tracking page."
        actions={<ExternalButton href="/marketplace" target="_blank" variant="outline" size="sm" iconRight={<ExternalLink className="size-4" aria-hidden />}>Open marketplace</ExternalButton>}
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { l: 'New orders', v: count('placed'), tone: 'text-go-600' },
          { l: 'Awaiting payment', v: count('confirmed'), tone: 'text-warn' },
          { l: 'Packing / on the way', v: count('paid') + count('packing') + count('out_for_delivery'), tone: 'text-brand-700' },
          { l: 'Paid order value', v: naira(revenue), tone: 'text-ok', hint: `${deliveredToday} delivered today` },
        ].map((k) => (
          <div key={k.l} className="rounded-2xl border border-line bg-white p-4">
            <p className="text-xs font-semibold text-muted">{k.l}</p>
            <p className={cn('mt-1 font-display text-2xl font-extrabold tabular-nums', k.tone)}>{k.v}</p>
            {k.hint && <p className="text-xs text-muted">{k.hint}</p>}
          </div>
        ))}
      </div>

      <div className="grid overflow-hidden rounded-2xl border border-line bg-white lg:h-[calc(100dvh-330px)] lg:min-h-[620px] lg:grid-cols-[380px_minmax(0,1fr)]">
        {showList && (
          <aside aria-label="Order list" className="flex min-h-0 flex-col border-line lg:border-r">
            <div className="space-y-2.5 border-b border-line p-3">
              <SearchField value={q} onChange={setQ} placeholder="Search name, phone, reference…" label="Search orders" />
              <ChipGroup
                label="Filter by status"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'active', label: 'Active', count: orders.filter(isActive).length },
                  { value: 'all', label: 'All', count: orders.length },
                  ...STATUSES.map((s) => ({ value: s, label: marketStatusLabel(s).replace(' — awaiting payment', ''), count: count(s) })),
                ]}
              />
            </div>
            <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto" role="listbox" aria-label="Market orders">
              {list.map((o) => (
                <li key={o.id} role="option" aria-selected={o.id === selId}>
                  <button type="button" onClick={() => setSelId(o.id)} className={cn('relative flex w-full gap-3 px-4 py-3 text-left transition', o.id === selId ? 'bg-brand-50' : 'hover:bg-surface-2/60')}>
                    {o.id === selId && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-brand-600" />}
                    <Avatar name={o.customer.name} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={cn('truncate text-sm text-ink-900', o.status === 'placed' ? 'font-bold' : 'font-semibold')}>{o.customer.name}</span>
                        {o.status === 'placed' && <span className="size-2 shrink-0 rounded-full bg-go-500" aria-label="New" />}
                        <span className="ml-auto shrink-0 text-[11px] text-muted">{timeAgo(o.createdAt)}</span>
                      </span>
                      <span className="block truncate text-xs text-text-2">{o.items.length} lines · {areaName(o.customer.areaId)}</span>
                      <span className="mt-1.5 flex items-center gap-2">
                        <StatusBadge status={o.status} />
                        <span className="text-xs font-semibold text-ink-900 tabular-nums">{naira(o.total)}</span>
                        <span className="ml-auto truncate font-mono text-[10px] text-muted">{o.reference.slice(-9)}</span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
              {!list.length && <li className="grid place-items-center px-6 py-16 text-center text-sm text-muted"><Search className="mb-2 size-5" aria-hidden />No orders here.</li>}
            </ul>
          </aside>
        )}

        {showDetail && (sel ? (
          <OrderDetail key={sel.id} order={sel} onBack={wide ? undefined : () => setSelId(null)} onChanged={(msg) => toast({ title: msg, body: sel.reference })} />
        ) : (
          <div className="grid place-items-center p-10 text-center text-sm text-muted"><ShoppingBasket className="mb-2 size-6" aria-hidden />Select an order.</div>
        ))}
      </div>
    </div>
  );
}

function OrderDetail({ order: o, onBack, onChanged }: { order: MarketOrder; onBack?: () => void; onChanged: (msg: string) => void }) {
  const [note, setNote] = useState('');
  const [adj, setAdj] = useState(String(o.adjustment || ''));
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<MarketOrderStatus | null>(null);

  const idx = marketStageIndex(o.status);
  const next = o.status === 'cancelled' ? undefined : marketStages[idx + 1];
  const prev = idx > 0 ? marketStages[idx - 1] : undefined;
  const customItems = o.items.filter((i) => i.custom);

  const move = (status: MarketOrderStatus, msg: string) => {
    marketService.setStatus(o.id, status, note);
    setLastUpdate(status);
    setNote('');
    onChanged(msg);
  };

  const saveAdj = () => {
    const n = Number(adj.replace(/[^\d-]/g, '')) || 0;
    marketService.setAdjustment(o.id, n);
    onChanged(`Total updated to ${naira(o.subtotal + o.deliveryFee + n)}`);
  };

  return (
    <section aria-label={`Order ${o.reference}`} className="flex min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
        {onBack && <button type="button" onClick={onBack} className="grid size-9 place-items-center rounded-xl hover:bg-surface-2" aria-label="Back to list"><ArrowLeft className="size-5" /></button>}
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs text-muted">{o.reference}</p>
          <p className="font-display text-lg font-bold text-ink-900">{o.customer.name}</p>
        </div>
        <StatusBadge status={o.status} />
        <ExternalButton href={`/marketplace/track/${o.reference}`} target="_blank" variant="ghost" size="sm" iconRight={<ExternalLink className="size-3.5" aria-hidden />}>Customer view</ExternalButton>
      </div>

      <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5">
        {/* Status control */}
        <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
          <p className="text-sm font-bold text-ink-900">Update status</p>
          {/* Stage stepper */}
          <ol className="mt-3 flex flex-wrap gap-1.5" aria-label="Order stages">
            {marketStages.map((s, i) => (
              <li key={s.key} className={cn('flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold', o.status === 'cancelled' ? 'bg-surface-2 text-muted' : i < idx ? 'bg-ok/15 text-ok' : i === idx ? 'bg-go-500 text-white' : 'bg-white text-muted ring-1 ring-line')}>
                {i < idx && o.status !== 'cancelled' && <Check className="size-3" aria-hidden />}{s.label.replace(' — awaiting payment', '')}
              </li>
            ))}
          </ol>
          {o.status === 'cancelled' ? (
            <p className="mt-4 text-sm text-text-2">This order is cancelled.</p>
          ) : o.status === 'delivered' ? (
            <p className="mt-4 text-sm text-ok">Delivered {formatDateTime(lastEvent(o)?.at)}. Nothing more to do.</p>
          ) : (
            <>
              <label htmlFor="status-note" className="mt-4 block text-xs font-semibold text-text-2">Message to customer (optional — shown on their tracking page)</label>
              <textarea
                id="status-note"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={next?.key === 'confirmed' ? 'e.g. Pay to GTBank 0123456789 (DoorstepGo). Tomatoes were ₦500 higher today.' : next?.key === 'out_for_delivery' ? 'e.g. Rider Chinedu, 0803… will call when close.' : 'Add a note…'}
                className="field-input mt-1.5 min-h-0 py-2.5"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                {next && <Button onClick={() => move(next.key, `Marked: ${next.label}`)} iconRight={<ArrowRight className="size-4" aria-hidden />}>{next.admin}</Button>}
                {prev && <Button variant="outline" onClick={() => move(prev.key, `Moved back to ${prev.label}`)} iconLeft={<Undo2 className="size-4" aria-hidden />}>Back a step</Button>}
                <Button variant="ghost" className="text-crit" onClick={() => setConfirmCancel(true)} iconLeft={<Ban className="size-4" aria-hidden />}>Cancel order</Button>
              </div>
            </>
          )}
          {lastUpdate && (
            <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-white p-3 ring-1 ring-line">
              <p className="flex-1 text-sm text-text-2">Let {o.customer.name.split(' ')[0]} know about the update:</p>
              <ExternalButton href={customerWhatsapp(o.customer.phone, customerMessage(o, lastUpdate, lastEvent(o)?.note))} target="_blank" rel="noopener noreferrer" size="sm" iconLeft={<MessageCircle className="size-4" aria-hidden />}>WhatsApp customer</ExternalButton>
            </div>
          )}
        </div>

        <DrawerSection title="Customer & delivery">
          <div className="grid gap-3 sm:grid-cols-2">
            <Kv label="Phone">{o.customer.phone}</Kv>
            {o.customer.email && <Kv label="Email">{o.customer.email}</Kv>}
            <Kv label="Area">{areaName(o.customer.areaId)}</Kv>
            <Kv label="Address">{o.customer.address}</Kv>
            {o.customer.landmark && <Kv label="Landmark">{o.customer.landmark}</Kv>}
            <Kv label="Delivery time">{o.deliveryWindow}</Kv>
            <Kv label="Placed">{formatDateTime(o.createdAt)}</Kv>
            <Kv label="Payment">{o.paid ? 'Paid' : 'Not paid yet'}</Kv>
          </div>
          {o.notes && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-ink-800"><b>Customer note:</b> {o.notes}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <ExternalButton href={telHref(o.customer.phone)} variant="outline" size="sm" iconLeft={<Phone className="size-4" aria-hidden />}>Call</ExternalButton>
            <ExternalButton href={customerWhatsapp(o.customer.phone, `Hello ${o.customer.name.split(' ')[0]}, this is DoorstepGo about your market order ${o.reference}.`)} target="_blank" rel="noopener noreferrer" variant="outline" size="sm" iconLeft={<MessageCircle className="size-4" aria-hidden />}>WhatsApp</ExternalButton>
            <ExternalButton href={`https://www.google.com/maps/search/${encodeURIComponent(`${o.customer.address}, ${areaName(o.customer.areaId)}, Awka`)}`} target="_blank" rel="noopener noreferrer" variant="outline" size="sm" iconLeft={<MapPin className="size-4" aria-hidden />}>Map</ExternalButton>
          </div>
        </DrawerSection>

        <DrawerSection title={`Shopping list (${o.items.reduce((s, i) => s + i.qty, 0)} items)`}>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {o.items.map((it, i) => (
              <li key={i} className="flex items-center gap-3 px-3 py-2.5">
                <span aria-hidden className="text-xl">{it.emoji}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{it.name}</p>
                  <p className="text-xs text-muted">{it.custom ? 'Custom item — price it below' : `${it.unit} · ${naira(it.price)} each`}</p>
                </div>
                <span className="rounded-lg bg-surface-2 px-2 py-0.5 text-sm font-bold tabular-nums">×{it.qty}</span>
                <span className="w-20 text-right text-sm font-semibold tabular-nums">{it.custom ? '—' : naira(it.price * it.qty)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex justify-between"><dt className="text-text-2">Listed items</dt><dd className="tabular-nums">{naira(o.subtotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-text-2">Delivery</dt><dd className="tabular-nums">{naira(o.deliveryFee)}</dd></div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-text-2">{customItems.length ? 'Custom items / adjustment' : 'Adjustment'}</dt>
              <dd className="flex items-center gap-2">
                <label htmlFor="adj" className="sr-only">Adjustment amount in naira</label>
                <input id="adj" inputMode="numeric" value={adj} onChange={(e) => setAdj(e.target.value)} placeholder="₦0" className="field-input h-9 w-28 text-right tabular-nums" />
                <Button size="sm" variant="soft" onClick={saveAdj}>Save</Button>
              </dd>
            </div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-bold"><dt>Total</dt><dd className="tabular-nums">{naira(o.total)}</dd></div>
          </dl>
        </DrawerSection>

        <DrawerSection title="History">
          <ol className="space-y-3">
            {[...o.history].reverse().map((h, i) => (
              <li key={i} className="flex gap-3 text-sm">
                <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', h.status === 'cancelled' ? 'bg-crit' : 'bg-ok')} aria-hidden />
                <div>
                  <p className="font-semibold text-ink-900">{marketStatusLabel(h.status)} <span className="font-normal text-muted">· {formatDateTime(h.at)}</span></p>
                  {h.note && <p className="text-text-2">{h.note}</p>}
                </div>
              </li>
            ))}
          </ol>
        </DrawerSection>
      </div>

      <Modal
        open={confirmCancel}
        onClose={() => setConfirmCancel(false)}
        title="Cancel this order?"
        description={`${o.customer.name} will see the order as cancelled on their tracking page.`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmCancel(false)}>Keep order</Button>
            <Button variant="danger" onClick={() => { move('cancelled', 'Order cancelled'); setConfirmCancel(false); }}>Cancel order</Button>
          </>
        }
      >
        <label htmlFor="cancel-note" className="text-sm font-semibold">Reason (shown to the customer)</label>
        <textarea id="cancel-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Customer asked to cancel" className="field-input mt-1.5 min-h-0 py-2.5" />
      </Modal>
    </section>
  );
}
