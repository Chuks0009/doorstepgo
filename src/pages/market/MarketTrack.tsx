import { useNavigate, useParams, useSearchParams } from '@/lib/router-compat';
import { motion } from 'framer-motion';
import { Ban, Clock, CreditCard, MapPin, MessageCircle, PackageCheck, Phone, ShoppingBasket, User } from 'lucide-react';
import { PageHero } from '@/components/layout/PageHero';
import { ButtonLink, ExternalButton, StatusBadge } from '@/components/ui';
import { TrackLookup, TrackNotFound, TrackingTimeline, CopyChip, SectionCard, KeyValue } from '@/components/tracking/TrackingParts';
import { findArea, DEFAULT_CITY } from '@/config/locations';
import { whatsappLink } from '@/config/site';
import { lastEvent, marketStageIndex, marketStages, marketStatusLabel } from '@/data/market';
import { useMarketOrders } from '@/hooks/useMarket';
import { usePageMeta } from '@/hooks';
import type { MarketOrder } from '@/types';
import { formatDateTime, naira } from '@/utils';

export default function MarketTrack() {
  usePageMeta('Track your market order');
  const { reference = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const orders = useMarketOrders();
  const order = reference ? orders.find((o) => o.reference.toLowerCase() === reference.toLowerCase()) : undefined;
  const samples = orders.slice(0, 3).map((o) => ({ ref: o.reference, note: marketStatusLabel(o.status) }));
  const go = (ref: string) => navigate(`/marketplace/track/${ref}`);

  return (
    <>
      <PageHero
        compact
        crumbs={[{ label: 'Marketplace', to: '/marketplace' }, { label: 'Track order' }]}
        eyebrow="Order tracking"
        title={order ? <>Order <span className="font-mono text-gradient-go">{order.reference.slice(-9)}</span></> : 'Track your market order'}
        subtitle={order ? marketStages[marketStageIndex(order.status)]?.customer ?? 'This order was cancelled.' : 'Enter the reference you got when you placed your order.'}
      >
        <TrackLookup prefix="MK" label="Track a marketplace order" initial={reference} samples={samples} onSubmit={go} />
      </PageHero>

      <div className="container-x py-12 sm:py-16">
        {reference && !order && <TrackNotFound reference={reference} samples={samples.map((s) => s.ref)} onPick={go} kind="delivery" />}
        {order && <OrderView order={order} fresh={params.get('new') === '1'} />}
        {!reference && (
          <div className="grid place-items-center py-6 text-center">
            <ShoppingBasket className="size-10 text-go-500" aria-hidden />
            <p className="mt-3 max-w-md text-text-2">Your reference looks like <span className="font-mono font-semibold text-ink-900">DSG-MK-XXXX-XXXX</span>. It’s on your order confirmation, and in your dashboard if you were signed in.</p>
            <ButtonLink to="/marketplace" variant="outline" className="mt-6">Back to the marketplace</ButtonLink>
          </div>
        )}
      </div>
    </>
  );
}

function OrderView({ order, fresh }: { order: MarketOrder; fresh: boolean }) {
  const cancelled = order.status === 'cancelled';
  // When cancelled, show progress up to the last real stage reached.
  const lastReal = [...order.history].reverse().find((h) => h.status !== 'cancelled')?.status ?? 'placed';
  const current = marketStageIndex(cancelled ? lastReal : order.status);
  const events = marketStages.map((s, i) => {
    const hit = [...order.history].reverse().find((h) => h.status === s.key);
    return { key: s.key, label: s.label, done: i <= current, at: hit?.at, note: hit?.note };
  });
  const progress = cancelled ? 0 : ((current + 1) / marketStages.length) * 100;
  const area = findArea(DEFAULT_CITY, order.customer.areaId);
  const customCount = order.items.filter((i) => i.custom).length;

  return (
    <div className="space-y-6">
      {fresh && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-4 rounded-3xl bg-ok/10 p-5 ring-1 ring-ok/30 sm:flex-row sm:items-center">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-ok text-white"><PackageCheck className="size-6" aria-hidden /></span>
          <div className="flex-1">
            <p className="font-display text-lg font-bold text-ink-900">Order placed! 🎉</p>
            <p className="text-sm text-text-2">Save your reference to track this order. We’ll call or WhatsApp {order.customer.phone} to confirm prices and payment.</p>
          </div>
          <CopyChip text={order.reference} label="Copy reference" />
        </motion.div>
      )}

      {/* Status card */}
      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
          <div>
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">Current status</p>
            <div className="mt-1.5 flex items-center gap-3">
              <StatusBadge status={order.status} className="text-sm" />
              <span className="text-sm text-muted">Updated {formatDateTime(lastEvent(order)?.at)}</span>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold tracking-wide text-muted uppercase">{order.paid ? 'Paid' : 'Amount to pay'}</p>
            <p className="font-display text-2xl font-extrabold tabular-nums">{naira(order.total)}</p>
          </div>
        </div>
        <div className="h-2 bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)} aria-label="Order progress">
          <motion.div className="h-full bg-gradient-to-r from-go-500 to-ok" initial={{ width: 0 }} animate={{ width: `${progress}%` }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} />
        </div>
        {order.status === 'confirmed' && !order.paid && (
          <div className="flex flex-col gap-3 border-t border-line bg-go-50/60 p-5 sm:flex-row sm:items-center">
            <CreditCard className="size-6 shrink-0 text-go-600" aria-hidden />
            <p className="flex-1 text-sm text-ink-800"><b>Your order is confirmed.</b> Please pay {naira(order.total)} using the payment details our team sent you, then send your receipt on WhatsApp.</p>
            <ExternalButton href={whatsappLink(`Hello DoorstepGo, I've paid for my market order ${order.reference}. Here is my receipt.`)} target="_blank" rel="noopener noreferrer" size="sm" iconLeft={<MessageCircle className="size-4" aria-hidden />}>Send receipt</ExternalButton>
          </div>
        )}
        {cancelled && (
          <div className="flex items-center gap-3 border-t border-line bg-crit/5 p-5 text-sm text-ink-800">
            <Ban className="size-5 shrink-0 text-crit" aria-hidden />
            <p>This order was cancelled.{lastEvent(order)?.note && ` ${lastEvent(order)?.note}`}</p>
          </div>
        )}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <SectionCard title="Progress" icon={<Clock className="size-5" />}>
          <TrackingTimeline events={events} current={current} cancelled={cancelled} />
        </SectionCard>

        <div className="space-y-6">
          <SectionCard title={`Items (${order.items.reduce((s, i) => s + i.qty, 0)})`} icon={<ShoppingBasket className="size-5" />}>
            <ul className="divide-y divide-line">
              {order.items.map((it, i) => (
                <li key={i} className="flex items-center gap-3 py-2.5">
                  <span aria-hidden className="text-2xl">{it.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{it.name}</p>
                    <p className="text-xs text-muted">{it.custom ? 'Shopping-list item' : it.unit} · ×{it.qty}</p>
                  </div>
                  <p className="text-sm font-semibold tabular-nums">{it.custom ? '—' : naira(it.price * it.qty)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
              <div className="flex justify-between"><dt className="text-text-2">Items</dt><dd className="tabular-nums">{naira(order.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-text-2">Delivery</dt><dd className="tabular-nums">{naira(order.deliveryFee)}</dd></div>
              {(order.adjustment !== 0 || customCount > 0) && (
                <div className="flex justify-between"><dt className="text-text-2">Shopping-list items & adjustments</dt><dd className="tabular-nums">{order.adjustment ? naira(order.adjustment) : 'To be confirmed'}</dd></div>
              )}
              <div className="flex justify-between border-t border-line pt-2 font-bold"><dt>Total</dt><dd className="tabular-nums">{naira(order.total)}</dd></div>
            </dl>
          </SectionCard>

          <SectionCard title="Delivery" icon={<MapPin className="size-5" />}>
            <div className="grid gap-1">
              <KeyValue label="Name"><span className="inline-flex items-center gap-1.5"><User className="size-3.5 text-muted" aria-hidden />{order.customer.name}</span></KeyValue>
              <KeyValue label="Phone"><span className="inline-flex items-center gap-1.5"><Phone className="size-3.5 text-muted" aria-hidden />{order.customer.phone}</span></KeyValue>
              <KeyValue label="Address">{order.customer.address}{area && `, ${area.name}`}</KeyValue>
              <KeyValue label="When">{order.deliveryWindow}</KeyValue>
              {order.customer.landmark && <KeyValue label="Landmark">{order.customer.landmark}</KeyValue>}
              {order.notes && <KeyValue label="Notes">{order.notes}</KeyValue>}
            </div>
          </SectionCard>

          <ExternalButton href={whatsappLink(`Hello DoorstepGo, I have a question about my market order ${order.reference}.`)} target="_blank" rel="noopener noreferrer" variant="outline" block iconLeft={<MessageCircle className="size-4" aria-hidden />}>
            Questions? Chat with us on WhatsApp
          </ExternalButton>
        </div>
      </div>
    </div>
  );
}
