import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from '@/lib/router-compat';
import { motion } from 'framer-motion';
import {
  ArrowRight, Box, CircleAlert, Clock, Flag, KeyRound, Link2, MapPin, Package, PackageCheck, Route, Search, Share2, Store,
} from 'lucide-react';
import { PageHero } from '@/components/layout/PageHero';
import { Badge, Button, ButtonLink, InfoNote, ExternalButton, StatusBadge, WhatsappGlyph } from '@/components/ui';
import { PageLoader } from '@/components/layout/PageLoader';
import { RouteMap } from '@/components/tracking/RouteMap';
import { ProofOfDelivery } from '@/components/tracking/ProofOfDelivery';
import { CopyChip, DriverCard, KeyValue, LiveAnnouncer, SectionCard, TrackIntro, TrackLookup, TrackNotFound, TrackingTimeline, useCopy } from '@/components/tracking/TrackingParts';
import { HelpPanel } from '@/components/support/HelpPanel';
import { useDeliveries } from '@/hooks/useData';
import { usePageMeta } from '@/hooks';
import { useTracked } from '@/hooks/useTracked';
import { deliveryService } from '@/services/api';
import { deliveryStages } from '@/config/stages';
import { findDeliveryCategory } from '@/data/services';
import { junctionLabel } from '@/config/locations';
import { site, whatsappLink } from '@/config/site';
import { formatDate, formatTime, maskPhone, naira, titleCase } from '@/utils';
import type { DeliveryBooking } from '@/types';

const STAGE_T = [-1, 0, 0.6, 1, 1.5, 1.85, 2];

const describe = (d: DeliveryBooking): Record<string, string> => ({
  received: 'We have your booking and are lining up the nearest available rider.',
  rider_assigned: `${d.rider?.name.split(' ')[0] ?? 'A rider'} accepted the job and is getting ready.`,
  heading_to_pickup: `Rider is on the way to ${d.market ? d.market.marketName : 'the pickup point'}.`,
  collected: d.market ? `Items collected from ${d.market.sellerName ?? 'the seller'} and checked by the rider.` : 'Package collected and checked by the rider.',
  in_transit: 'Your package is on the move through the city.',
  approaching: 'Rider is a few minutes away — have the 4-digit delivery code ready.',
  delivered: 'Package handed over at the destination.',
});

export default function TrackDeliveryPage() {
  usePageMeta('Track a delivery', 'Live delivery tracking with timeline, rider details and proof of delivery.');
  const [params, setParams] = useSearchParams();
  const ref = (params.get('ref') ?? '').trim();
  const deliveries = useDeliveries();
  const tracked = useTracked(ref, deliveries, deliveryService.lookup);
  const resultsRef = useRef<HTMLDivElement>(null);

  const lookup = (r: string) => {
    setParams({ ref: r });
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  return (
    <>
      <PageHero
        compact
        crumbs={[{ label: 'Track delivery' }]}
        eyebrow="Delivery tracking"
        title={<>Where's my <span className="text-gradient-go">package?</span></>}
        subtitle="Enter your delivery reference to follow every stage — from rider assignment to doorstep handover."
      >
        <TrackLookup prefix="DL" label="Track a delivery by reference" samples={[]} initial={ref} onSubmit={lookup} />
      </PageHero>

      <div ref={resultsRef} className="scroll-mt-20 bg-canvas py-12 lg:py-16">
        <div className="container-x">
          {!ref ? (
            <TrackIntro
              steps={[
                { icon: <Search />, title: 'Find your reference', body: 'It starts with DSG-DL and is in your confirmation SMS, email and dashboard.' },
                { icon: <Route />, title: 'Follow seven stages', body: 'From booking received to delivery completed, each update is timestamped.' },
                { icon: <KeyRound />, title: 'Confirm handover', body: 'Recipients confirm with a 4-digit code, a photo or their name.' },
              ]}
              aside={<HelpPanel message="Hello DoorstepGo, I need help tracking a delivery." />}
            />
          ) : tracked.status === 'found' ? (
            <DeliveryTracker key={tracked.record.id} delivery={tracked.record} />
          ) : tracked.status === 'loading' || tracked.status === 'idle' ? (
            <PageLoader light />
          ) : (
            <TrackNotFound reference={ref} kind="delivery" samples={[]} onPick={lookup} />
          )}
        </div>
      </div>
    </>
  );
}

function DeliveryTracker({ delivery: d }: { delivery: DeliveryBooking }) {
  const { copy } = useCopy();
  const idx = Math.max(0, deliveryStages.findIndex((s) => s.key === d.stage));
  const cancelled = d.status === 'cancelled';
  const delivered = d.stage === 'delivered';
  const live = !cancelled && !delivered;
  const [announce, setAnnounce] = useState('');
  const prevStage = useRef(d.stage);
  const descriptions = describe(d);

  useEffect(() => {
    if (prevStage.current !== d.stage) {
      prevStage.current = d.stage;
      setAnnounce(`Delivery update: ${deliveryStages[idx].label}. ${descriptions[d.stage]}`);
    }
  }, [d.stage, idx, descriptions]);


  const category = findDeliveryCategory(d.categoryId);
  const pickupLabel = junctionLabel(d.pickup.cityId, d.pickup.junctionId);
  const dropLabel = junctionLabel(d.dropoff.cityId, d.dropoff.junctionId);
  const scheduledLater = idx === 0 && d.pickupMode === 'scheduled';
  const etaLabel = cancelled ? undefined : delivered ? 'Delivered' : scheduledLater ? `Pickup ${formatDate(d.date, { day: 'numeric', month: 'short' })}` : deliveryStages[idx].label;
  const pct = Math.round((idx / (deliveryStages.length - 1)) * 100);
  const shareUrl = `${window.location.origin}/track-delivery?ref=${d.reference}`;
  const shareText = `Track my DoorstepGo delivery ${d.reference}: ${shareUrl}`;

  return (
    <div className="space-y-6">
      <LiveAnnouncer message={announce} />

      {/* Status header */}
      <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="noise relative isolate overflow-hidden rounded-3xl bg-ink-radial p-6 text-white shadow-lift sm:p-8" aria-labelledby="dl-status">
        <div className="grid-lines absolute inset-0 -z-10 opacity-50" aria-hidden />
        <div className="absolute -top-20 right-0 -z-10 size-72 rounded-full bg-go-500/25 blur-3xl" aria-hidden />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <CopyChip text={d.reference} label="Reference" />
            <StatusBadge status={cancelled ? 'cancelled' : d.stage} />
            <StatusBadge status={d.paymentStatus} />
          </div>
          {category && <span className="inline-flex items-center gap-1.5 text-sm text-white/60"><Package className="size-4" aria-hidden /> {category.name}</span>}
        </div>
        <div className="mt-6 grid gap-6 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className="text-xs font-bold tracking-[0.14em] text-go-300 uppercase">{cancelled ? 'Cancelled' : delivered ? 'Completed' : `Stage ${idx + 1} of ${deliveryStages.length}`}</p>
            <h2 id="dl-status" className="font-headline mt-2 text-3xl sm:text-4xl">{cancelled ? 'Delivery cancelled' : deliveryStages[idx].label}</h2>
            <p className="mt-2 max-w-xl text-white/70">{cancelled ? 'This delivery was cancelled. If you already paid, our team will arrange your refund.' : descriptions[d.stage]}</p>
          </div>
          {!cancelled && (
            <div className="rounded-2xl border border-white/10 bg-white/5 px-5 py-4 backdrop-blur md:text-right">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-white/60 md:justify-end"><Clock className="size-3.5" aria-hidden /> {delivered ? 'Delivered' : scheduledLater ? 'Scheduled pickup' : 'Progress'}</p>
              <p className="mt-1 font-display text-3xl font-extrabold tabular-nums">
                {delivered ? formatTime(new Date(d.timeline[6]?.at ?? Date.now()).toTimeString().slice(0, 5)) : scheduledLater ? formatTime(d.time) : `${idx + 1}/${deliveryStages.length}`}
              </p>
              <p className="text-xs text-white/50">{scheduledLater ? formatDate(d.date) : delivered ? 'Handover recorded' : 'Stages complete · updates live'}</p>
            </div>
          )}
        </div>
        {!cancelled && (
          <div className="mt-6">
            <div className="h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Delivery progress">
              <motion.div className="h-full rounded-full bg-gradient-to-r from-brand-500 via-go-500 to-amber-glow" initial={false} animate={{ width: `${Math.max(4, pct)}%` }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }} />
            </div>
            <div className="mt-2 flex justify-between text-[11px] font-semibold text-white/50"><span>Received</span><span>{pct}%</span><span>Delivered</span></div>
          </div>
        )}
      </motion.section>

      <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr]">
        {/* Main column */}
        <div className="min-w-0 space-y-6">
          <RouteMap t={cancelled ? -1 : STAGE_T[idx]} vehicle="bike" pickupLabel={d.market?.marketName ?? pickupLabel} dropLabel={dropLabel} etaLabel={etaLabel} live={live} />

          <SectionCard title="Tracking timeline" icon={<Route />} action={<Badge tone={cancelled ? 'crit' : delivered ? 'ok' : 'go'} dot>{cancelled ? 'Stopped' : delivered ? 'Complete' : 'Live'}</Badge>}>
            <div aria-live="polite">
              <TrackingTimeline events={d.timeline} current={idx} descriptions={descriptions} cancelled={cancelled} />
            </div>
          </SectionCard>

          <SectionCard title="Proof of delivery" icon={<PackageCheck />}>
            <ProofOfDelivery delivery={d} stageIndex={idx} />
          </SectionCard>
        </div>

        {/* Side column */}
        <div className="min-w-0 space-y-6 lg:sticky lg:top-24 lg:self-start">
          <DriverCard driver={d.rider} role="Rider" pendingText="We'll show their name, bike and plate as soon as they accept." />

          <SectionCard title="Shipment" icon={<Box />}>
            <div className="relative space-y-4 pl-6">
              <span className="absolute top-2 bottom-2 left-[7px] w-0.5 bg-gradient-to-b from-brand-500 to-go-500" aria-hidden />
              <div className="relative">
                <span className="absolute top-1 -left-6 grid size-4 place-items-center rounded-full bg-brand-500 ring-4 ring-brand-100" aria-hidden />
                <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">{d.market ? <Store className="size-3.5" aria-hidden /> : <MapPin className="size-3.5" aria-hidden />} Pickup · {d.sender.name}</p>
                <p className="text-sm font-semibold text-ink-900">{d.pickup.address}</p>
                <p className="text-xs text-muted">{pickupLabel} · {maskPhone(d.sender.phone.replace(/\s/g, ''))}</p>
              </div>
              <div className="relative">
                <span className="absolute top-1 -left-6 grid size-4 place-items-center rounded-full bg-go-500 ring-4 ring-go-100" aria-hidden />
                <p className="flex items-center gap-1.5 text-xs font-semibold text-muted"><Flag className="size-3.5" aria-hidden /> Drop-off · {d.recipient.name}</p>
                <p className="text-sm font-semibold text-ink-900">{d.dropoff.address}</p>
                <p className="text-xs text-muted">{dropLabel} · {maskPhone(d.recipient.phone.replace(/\s/g, ''))}</p>
              </div>
            </div>
            <dl className="mt-5 border-t border-line pt-2">
              <KeyValue label="Package">{d.packageDescription}</KeyValue>
              <KeyValue label="Size & weight">{titleCase(d.packageSize)} · {d.weightKg} kg · {d.packages} pc{d.packages > 1 ? 's' : ''}</KeyValue>
              <KeyValue label="Speed">{titleCase(d.urgency)}</KeyValue>
              {d.market && <KeyValue label="Market stall">{d.market.stallLocation ?? '—'}</KeyValue>}
              {d.handling.length > 0 && <KeyValue label="Handling">{d.handling.map(titleCase).join(', ')}</KeyValue>}
              <KeyValue label="Fare (estimate)">{naira(d.fare.total)}</KeyValue>
            </dl>
          </SectionCard>

          <SectionCard title="Share & get help" icon={<Share2 />}>
            <div className="grid gap-2">
              <Button variant="outline" block iconLeft={<Link2 className="size-4" />} onClick={() => copy(shareUrl, 'Tracking link copied')}>Copy tracking link</Button>
              <ExternalButton href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer" variant="soft" block iconLeft={<WhatsappGlyph className="size-4" />}>
                Share via WhatsApp
              </ExternalButton>
              <ButtonLink to={`/contact?topic=complaint&ref=${d.reference}#complaint`} variant="ghost" block iconLeft={<CircleAlert className="size-4" />}>Report a problem</ButtonLink>
              <ExternalButton href={whatsappLink(`Hello ${site.name}, I need help with delivery ${d.reference}.`)} target="_blank" rel="noopener noreferrer" variant="ink" block iconLeft={<WhatsappGlyph className="size-4" />} iconRight={<ArrowRight className="size-4" />}>
                WhatsApp support
              </ExternalButton>
            </div>
          </SectionCard>

          <InfoNote compact>Stages update live as your rider and our dispatch team progress the delivery. The map shows progress, not GPS position.</InfoNote>
        </div>
      </div>
    </div>
  );
}
