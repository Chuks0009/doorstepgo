import { useEffect, useState } from 'react';
import { useParams } from '@/lib/router-compat';
import { motion } from 'framer-motion';
import { ArrowRight, Banknote, Bike, CalendarDays, FileSearch, LayoutDashboard, MapPinned, Package, Printer, Receipt as ReceiptIcon } from 'lucide-react';
import { PageHero } from '@/components/layout/PageHero';
import { Button, ButtonLink, ExternalButton, InfoNote, ProgressSteps, SmartImage, StatusBadge, WhatsappGlyph } from '@/components/ui';
import { PageLoader } from '@/components/layout/PageLoader';
import { FareBreakdown } from '@/components/booking/FareBreakdown';
import { RouteTimeline, type RoutePoint } from '@/components/booking/RouteTimeline';
import { Confetti, RouteDraw, SuccessBadge } from '@/components/booking/Celebration';
import { pricing, sizeOptions } from '@/config/pricing';
import { whatsappLink } from '@/config/site';
import { findDeliveryCategory, findTier } from '@/data/services';
import { img } from '@/data/images';
import { useAuth } from '@/context/AuthContext';
import { usePageMeta } from '@/hooks';
import { useBookings, useDeliveries } from '@/hooks/useData';
import { bookingService, deliveryService } from '@/services/api';
import { KEYS, storage } from '@/services/storage';
import type { DeliveryBooking, RideBooking } from '@/types';
import { formatDate, formatTime, naira, pluralize, titleCase } from '@/utils';

/** Booking confirmation. Payment is collected by the rider on arrival while online payment is off. */
export default function CheckoutPage() {
  const { reference = '' } = useParams();
  usePageMeta('Booking confirmed', 'Your DoorstepGo booking reference, route and fare.');
  const bookings = useBookings();
  const deliveries = useDeliveries();
  const key = reference.toLowerCase();
  // Signed-in owners see the live record; guests fall back to the copy saved when they booked, then a public lookup.
  const live = bookings.find((b) => b.reference.toLowerCase() === key || b.id === reference) ?? deliveries.find((d) => d.reference.toLowerCase() === key || d.id === reference);
  const saved = storage.get<RideBooking | DeliveryBooking | null>(KEYS.draft(`created:${reference.toUpperCase()}`), null);
  const [fetched, setFetched] = useState<RideBooking | DeliveryBooking | null | undefined>(undefined);

  useEffect(() => {
    if (live || !reference) return;
    let off = false;
    const isDelivery = /-DL-/i.test(reference);
    (isDelivery ? deliveryService.lookup(reference) : bookingService.lookup(reference))
      .then((r) => !off && setFetched(r ?? null))
      .catch(() => !off && setFetched(null));
    return () => {
      off = true;
    };
  }, [live, reference]);

  // Keep the guest's saved delivery code (the public lookup never returns it).
  const record = live ?? (fetched ? ({ ...saved, ...fetched, ...(saved && 'deliveryCode' in saved ? { deliveryCode: saved.deliveryCode } : {}) } as RideBooking | DeliveryBooking) : saved);
  if (!record && fetched === undefined && reference) return <PageLoader light />;
  if (!record) return <NotFoundState reference={reference} />;
  const isRide = 'tierId' in record;
  return <Confirmation ride={isRide ? (record as RideBooking) : undefined} delivery={isRide ? undefined : (record as DeliveryBooking)} />;
}

function Confirmation({ ride, delivery }: { ride?: RideBooking; delivery?: DeliveryBooking }) {
  const { user } = useAuth();
  const booking = (ride ?? delivery)!;
  const isRide = !!ride;
  const fare = booking.fare;
  const [fresh] = useState(() => Date.now() - new Date(booking.createdAt).getTime() < 5 * 60_000);

  const tier = ride ? findTier(ride.tierId) : undefined;
  const cat = delivery ? findDeliveryCategory(delivery.categoryId) : undefined;
  const serviceName = tier?.name ?? cat?.name ?? 'DoorstepGo service';
  const image = tier?.image ?? cat?.image;

  const routePoints: RoutePoint[] = ride
    ? [{ kind: 'pickup', title: 'Pickup', loc: ride.pickup }, ...(ride.stops ?? []).map((s, i) => ({ kind: 'stop' as const, title: `Stop ${i + 1}`, loc: s })), { kind: 'dropoff', title: 'Destination', loc: ride.dropoff }]
    : [
        { kind: 'pickup', title: delivery!.market ? 'Market pickup' : 'Pickup', loc: delivery!.pickup, note: delivery!.market?.marketName },
        { kind: delivery!.extraDropoffs?.length ? 'stop' : 'dropoff', title: 'Drop-off', loc: delivery!.dropoff, note: `For ${delivery!.recipient.name}` },
        ...(delivery!.extraDropoffs ?? []).map((d, i, arr) => ({ kind: (i === arr.length - 1 ? 'dropoff' : 'stop') as RoutePoint['kind'], title: `Drop-off ${i + 2}`, loc: d, note: `For ${d.recipient.name}` })),
      ];

  const details: { label: string; value: string }[] = ride
    ? [
        { label: 'Pickup', value: `${formatDate(ride.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · ${formatTime(ride.time)}` },
        { label: 'Passengers', value: `${ride.passengers}${ride.vehicles && ride.vehicles > 1 ? ` · ${pluralize(ride.vehicles, 'vehicle')}` : ''}` },
        { label: 'Trip', value: ride.tripType === 'return' ? `Return · ${formatDate(ride.returnDate)} ${formatTime(ride.returnTime)}` : 'One-way' },
        ...(ride.shuttleType ? [{ label: 'Shuttle', value: ride.shuttleType }] : []),
        ...(ride.recurring ? [{ label: 'Recurring', value: `${titleCase(ride.recurring.frequency)} until ${formatDate(ride.recurring.until)}` }] : []),
      ]
    : [
        { label: 'Pickup', value: delivery!.pickupMode === 'scheduled' ? `${formatDate(delivery!.date)} · ${formatTime(delivery!.time)}` : 'Immediate' },
        { label: 'Speed', value: pricing.delivery.urgency[delivery!.urgency]?.label ?? delivery!.urgency },
        { label: 'Package', value: `${sizeOptions.find((s) => s.id === delivery!.packageSize)?.label ?? delivery!.packageSize} · ${delivery!.weightKg} kg · ${pluralize(delivery!.packages, 'item')}` },
        { label: 'Sender', value: `${delivery!.sender.name}` },
      ];

  const trackHref = isRide ? `/track-booking?ref=${booking.reference}` : `/track-delivery?ref=${booking.reference}`;
  const dashHref = isRide ? `/dashboard/bookings/${booking.id}` : `/dashboard/deliveries/${booking.id}`;
  const waHref = whatsappLink(`Hello DoorstepGo 👋 I need help with ${isRide ? 'booking' : 'delivery'} ${booking.reference}.`);
  const cancelled = booking.status === 'cancelled';

  return (
    <>
      <section className="no-print noise relative isolate overflow-hidden bg-ink-950 text-white">
        <div aria-hidden className="absolute inset-0 -z-10 bg-ink-radial" />
        <div aria-hidden className="grid-lines absolute inset-0 -z-10 opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <div className="container-x relative pt-[calc(72px+3rem)] pb-20 text-center">
          {fresh && !cancelled && <Confetti />}
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col items-center">
            <SuccessBadge tone={cancelled ? 'warn' : 'ok'} />
            <p className="mt-6 eyebrow-dark"><Banknote className="size-3.5" aria-hidden /> Pay on arrival</p>
            <h1 className="font-headline mt-4 max-w-2xl text-3xl text-balance sm:text-5xl" tabIndex={-1}>
              {cancelled ? 'This booking was cancelled' : <>Booking received. <span className="text-gradient-go">We’re on it.</span></>}
            </h1>
            <p className="mt-4 max-w-xl text-white/70">
              {cancelled
                ? 'No payment is due. You can make a new booking at any time.'
                : isRide
                  ? 'We’ll assign a driver and update you here and in your notifications.'
                  : delivery!.deliveryCode
                    ? `Share delivery code ${delivery!.deliveryCode} with your recipient — they’ll need it on arrival.`
                    : 'Your recipient will need the delivery code we showed when you booked.'}{' '}
              Reference <span className="font-mono font-semibold text-white">{booking.reference}</span>.
            </p>
          </motion.div>
          <div className="mx-auto mt-8 max-w-xl"><RouteDraw /></div>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink to={trackHref} size="lg" iconLeft={<MapPinned className="size-4" />}>Track {isRide ? 'ride' : 'delivery'}</ButtonLink>
            {user && <ButtonLink to={dashHref} size="lg" variant="glass" iconLeft={<LayoutDashboard className="size-4" />}>View in dashboard</ButtonLink>}
          </div>
        </div>
      </section>

      <section className="bg-canvas pb-24">
        <div className="container-x">
          <div className="no-print relative z-10 -mt-8 rounded-3xl border border-line bg-white p-4 shadow-lift sm:p-6">
            <ProgressSteps steps={['Booking', 'Confirmation', isRide ? 'Driver assigned' : 'Rider assigned']} current={1} />
          </div>
          <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0 space-y-6">
              <section aria-labelledby="sum-h" className="overflow-hidden rounded-3xl border border-line bg-white shadow-soft">
                <div className="flex flex-wrap items-center gap-4 border-b border-line p-5 sm:p-6">
                  {image && <SmartImage src={img(image, 240)} alt="" className="size-16 shrink-0 rounded-2xl" />}
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-xs font-bold tracking-[0.14em] text-muted uppercase">
                      {isRide ? <Bike className="size-3.5" aria-hidden /> : <Package className="size-3.5" aria-hidden />} {isRide ? 'Ride booking' : 'Delivery booking'}
                    </p>
                    <h2 id="sum-h" className="font-display text-xl font-bold text-ink-900">{serviceName}</h2>
                    <p className="font-mono text-sm text-text-2">{booking.reference}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <StatusBadge status={booking.status} />
                    <StatusBadge status={booking.paymentStatus} />
                  </div>
                </div>
                <div className="grid gap-6 p-5 sm:grid-cols-2 sm:p-6">
                  <RouteTimeline points={routePoints} />
                  <dl className="space-y-3 text-sm">
                    {details.map((d) => (
                      <div key={d.label}>
                        <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{d.label}</dt>
                        <dd className="font-medium text-ink-900">{d.value}</dd>
                      </div>
                    ))}
                    {delivery?.deliveryCode && (
                      <div>
                        <dt className="text-xs font-semibold tracking-wide text-muted uppercase">Delivery code</dt>
                        <dd className="font-mono text-lg font-bold tracking-[0.3em] text-ink-900">{delivery.deliveryCode}</dd>
                      </div>
                    )}
                  </dl>
                </div>
                {delivery?.market && (
                  <p className="mx-5 mb-5 rounded-xl bg-go-50 px-4 py-3 text-[13px] text-go-800 sm:mx-6">
                    <strong>Market pickup:</strong> the fare covers pickup, assistance and delivery only. Payment to sellers is arranged separately.
                  </p>
                )}
              </section>
              <FareBreakdown fare={fare} title="Estimated fare" />
            </div>

            <aside className="no-print space-y-3 lg:sticky lg:top-24">
              {!cancelled && (
                <div className="rounded-3xl bg-ink-900 p-6 text-white shadow-lift">
                  <p className="text-xs font-bold tracking-[0.16em] text-go-300 uppercase">Pay on arrival</p>
                  <p className="mt-2 font-display text-4xl font-extrabold tabular-nums">{naira(fare.total)}</p>
                  <p className="mt-2 text-sm text-white/65">Pay your {isRide ? 'driver' : 'rider'} in cash or by bank transfer when the {isRide ? 'trip' : 'delivery'} is complete. The final amount may change slightly if the route changes.</p>
                </div>
              )}
              <Button block size="lg" variant="ink" iconLeft={<Printer className="size-4" />} onClick={() => window.print()}>Print summary</Button>
              <ButtonLink block size="lg" variant="outline" to={trackHref} iconLeft={<MapPinned className="size-4" />}>Track {isRide ? 'booking' : 'delivery'}</ButtonLink>
              <ExternalButton block size="lg" variant="outline" href={waHref} target="_blank" rel="noopener noreferrer" iconLeft={<WhatsappGlyph className="size-4 text-[#25D366]" />}>WhatsApp support</ExternalButton>
              <ButtonLink block size="lg" variant="ghost" to={isRide ? '/booking' : '/delivery'} iconRight={<ArrowRight className="size-4" />}>Book another</ButtonLink>
              <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-4 text-sm text-text-2">
                <CalendarDays className="size-5 shrink-0 text-brand-600" aria-hidden />
                Free cancellation within {pricing.cancellation.freeWindowMinutes} minutes of booking.
              </div>
              <InfoNote compact />
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}

function NotFoundState({ reference }: { reference: string }) {
  return (
    <>
      <PageHero compact crumbs={[{ label: 'Booking' }]} eyebrow={<><ReceiptIcon className="size-3.5" aria-hidden /> Booking</>} title="We couldn’t find that booking" subtitle={<>No booking matches <span className="font-mono font-semibold text-white">{reference || '—'}</span>.</>} />
      <section className="bg-canvas py-16">
        <div className="container-x max-w-3xl">
          <div className="rounded-3xl border border-line bg-white p-8 text-center shadow-soft">
            <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-brand-50 text-brand-600"><FileSearch className="size-7" aria-hidden /></span>
            <h2 className="font-headline mt-4 text-2xl text-ink-900">Let’s get you back on track</h2>
            <p className="mx-auto mt-2 max-w-md text-text-2">Check the reference (e.g. DSG-RD-XXXX-XXXX), look it up in your dashboard, or start a new booking.</p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <ButtonLink to="/booking" size="lg" iconLeft={<Bike className="size-4" />}>Book a ride</ButtonLink>
              <ButtonLink to="/delivery" size="lg" variant="brand" iconLeft={<Package className="size-4" />}>Send a delivery</ButtonLink>
              <ButtonLink to="/track-booking" size="lg" variant="outline" iconLeft={<MapPinned className="size-4" />}>Track a booking</ButtonLink>
              <ButtonLink to="/dashboard/bookings" size="lg" variant="outline" iconLeft={<LayoutDashboard className="size-4" />}>My bookings</ButtonLink>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
