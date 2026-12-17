import { useMemo, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, BadgeCheck, CalendarDays, Car, MapPin, MessageCircle, Phone, Search, Snowflake, Sparkles, User, Wallet } from 'lucide-react';
import { PageHero } from '@/components/layout/PageHero';
import { Button, ButtonLink, ExternalButton, Icon, Input, Reveal, Segmented, SectionHeading, Select, Stepper, Tabs, Textarea } from '@/components/ui';
import { GlowOrbs } from '@/components/services/Motifs';
import { ServiceCTA } from '@/components/services/ServiceCTA';
import {
  charterVehicles, interstatePartner, interstateRoutes, interstateWhatsappLink, pickupPoints, routeGroups, travelRules, waybillServices,
  type InterstateRoute, type PickupRegion,
} from '@/config/interstate';
import { images } from '@/data/images';
import { usePageMeta } from '@/hooks';
import { cn, formatDate, naira, todayISO } from '@/utils';
import { phone as phoneRule } from '@/utils/validation';

type Group = (typeof routeGroups)[number]['value'];

const highlights = [
  { I: MapPin, t: 'Free pickup', d: 'Inside UNIZIK, hostels and Ifite junctions' },
  { I: Snowflake, t: 'AC Sienna', d: 'Comfortable, air-conditioned rides' },
  { I: BadgeCheck, t: 'Student discount', d: 'Subsidised fares for students' },
  { I: Wallet, t: '2 bags included', d: 'Two average-size bags at no extra cost' },
];

const routeLabel = (r: InterstateRoute) => `${r.from} ${r.twoWay ? '⇄' : '→'} ${r.to}`;

export default function InterstatePage() {
  usePageMeta(
    'Interstate Travel for Students',
    'Travel from UNIZIK and Awka to Lagos, Abuja, Enugu and Ghana with 1st Anambra Comfort Line. Free pickup, AC Sienna and student fares. Charter hire and waybill too.',
  );

  const [group, setGroup] = useState<Group>('outbound');
  const [routeId, setRouteId] = useState(interstateRoutes[0].id);
  const route = interstateRoutes.find((r) => r.id === routeId)!;

  const chooseRoute = (id: string) => {
    setRouteId(id);
    document.getElementById('book')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Services', to: '/services' }, { label: 'Interstate Travel' }]}
        eyebrow={`In partnership with ${interstatePartner.name}`}
        title={<>Going home? <span className="text-gradient-go">We’ll pick you up.</span></>}
        subtitle="Book student trips from UNIZIK and Awka to Lagos, Abuja, Enugu and Ghana. We pick you up for free inside school or at your junction, in an air-conditioned Sienna, at student prices."
        image={images.shuttle[1].src}
        imageAlt={images.shuttle[1].alt}
        actions={
          <>
            <ButtonLink to="#book" size="lg" iconRight={<ArrowRight className="size-5" aria-hidden />} onClick={(e) => { e.preventDefault(); chooseRoute(routeId); }}>
              Reserve a seat
            </ButtonLink>
            <ButtonLink to="#fares" variant="glass" size="lg" onClick={(e) => { e.preventDefault(); document.getElementById('fares')?.scrollIntoView({ behavior: 'smooth' }); }}>
              See fares
            </ButtonLink>
          </>
        }
      />

      {/* Highlights */}
      <section className="relative z-10 container-x -mt-8 sm:-mt-10">
        <Reveal>
          <ul className="grid gap-px overflow-hidden rounded-3xl border border-line bg-line shadow-lift sm:grid-cols-2 lg:grid-cols-4">
            {highlights.map(({ I, t, d }) => (
              <li key={t} className="flex gap-4 bg-white p-5 sm:p-6">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-sheen text-white"><I className="size-5" aria-hidden /></span>
                <div>
                  <p className="font-bold text-ink-900">{t}</p>
                  <p className="mt-0.5 text-sm text-text-2">{d}</p>
                </div>
              </li>
            ))}
          </ul>
        </Reveal>
      </section>

      {/* Fares */}
      <section id="fares" className="container-x scroll-mt-24 py-16 sm:py-24">
        <SectionHeading
          eyebrow="Student fares"
          title="Routes and prices."
          subtitle="Prices are per seat, with the student discount already applied. Pick a route to reserve your seat."
          action={<Segmented label="Route group" value={group} onChange={setGroup} options={routeGroups.map((g) => ({ value: g.value, label: g.label }))} className="max-sm:w-full max-sm:overflow-x-auto" size="sm" />}
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {interstateRoutes.filter((r) => r.group === group).map((r, i) => (
              <motion.article
                key={r.id}
                layout
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ delay: i * 0.05 }}
                className={cn('card flex flex-col p-6', routeId === r.id && 'ring-2 ring-go-500')}
              >
                <p className="text-xs font-bold tracking-[0.14em] text-muted uppercase">{interstatePartner.vehicle} · AC</p>
                <div className="mt-3 flex items-center gap-3">
                  <span className="font-display text-lg font-bold text-ink-900">{r.from}</span>
                  <span aria-hidden className="relative h-px flex-1 bg-line-strong"><span className="absolute -top-1 right-0 size-2 rounded-full bg-go-500" /></span>
                  <span className="sr-only">{r.twoWay ? 'to and from' : 'to'}</span>
                  <span className="font-display text-lg font-bold text-ink-900">{r.to}</span>
                </div>
                {r.twoWay && <p className="mt-1 text-xs font-semibold text-brand-700">Same fare both ways</p>}
                {r.note && <p className="mt-1 text-xs font-semibold text-warn">{r.note}</p>}
                <div className="mt-5 flex items-end gap-2">
                  <p className="font-display text-3xl font-extrabold text-ink-900 tabular-nums">{naira(r.fare)}</p>
                  {r.oldFare && <p className="pb-1 text-sm text-muted line-through tabular-nums"><span className="sr-only">was </span>{naira(r.oldFare)}</p>}
                </div>
                <p className="text-xs text-muted">per seat</p>
                <Button className="mt-5" variant={routeId === r.id ? 'go' : 'outline'} block onClick={() => chooseRoute(r.id)} iconRight={<ArrowRight className="size-4" aria-hidden />}>
                  Book this route
                </Button>
              </motion.article>
            ))}
          </AnimatePresence>
        </div>
      </section>

      {/* Booking */}
      <section id="book" className="noise relative isolate scroll-mt-20 overflow-hidden bg-ink-950 py-20 text-white sm:py-28">
        <GlowOrbs />
        <div className="container-x grid items-start gap-10 lg:grid-cols-[1fr_1.3fr]">
          <div className="lg:sticky lg:top-28">
            <SectionHeading dark eyebrow="Reserve your seat" title="Book your trip in a minute." subtitle={`Fill in your details and send them to the ${interstatePartner.short} booking desk on WhatsApp. They’ll confirm your seat, pickup time and payment.`} />
            <ul className="mt-8 space-y-3 text-sm text-white/75">
              <li className="flex gap-3"><Sparkles className="size-5 shrink-0 text-go-300" aria-hidden />Book early. Seats fill up fast at the end of the semester.</li>
              <li className="flex gap-3"><Phone className="size-5 shrink-0 text-go-300" aria-hidden />Booking line: <a className="font-semibold text-white underline" href={interstateWhatsappLink('Hello, I want to book a trip.')} target="_blank" rel="noopener noreferrer">{interstatePartner.displayNumber}</a></li>
            </ul>
          </div>
          <BookingForm route={route} onRouteChange={setRouteId} />
        </div>
      </section>

      {/* Pickup points */}
      <PickupDirectory />

      {/* Charter */}
      <section id="charter" className="container-x scroll-mt-24 pb-16 sm:pb-24">
        <div className="card grid gap-8 overflow-hidden p-6 sm:p-10 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <span className="eyebrow">Charter & hire</span>
            <h2 className="font-headline mt-4 text-3xl text-ink-900 sm:text-4xl">Hire a whole car for your trip.</h2>
            <p className="mt-3 text-text-2">Cabs, executive and luxury cars for trips, events, visiting family or moving as a group. Choose a vehicle and ask for a price.</p>
          </div>
          <CharterPicker />
        </div>
      </section>

      {/* Waybill */}
      <section id="waybill" className="container-x scroll-mt-24 pb-16 sm:pb-24">
        <SectionHeading eyebrow="Waybill & logistics" title="Sending things, not people?" subtitle="UNIZIK and Awka ⇄ Lagos, Abuja, Enugu and Ghana." />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {waybillServices.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.05}>
              <div className="card flex h-full flex-col p-5">
                <span className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-700"><Icon name={s.icon} className="size-5" /></span>
                <h3 className="mt-4 font-bold text-ink-900">{s.title}</h3>
                <p className="mt-1 flex-1 text-sm text-text-2">{s.body}</p>
                <a
                  href={interstateWhatsappLink(`Hello ${interstatePartner.short}, I need ${s.title.toLowerCase()}. Please send me a price.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:text-brand-600"
                >
                  Get a price <ArrowRight className="size-4" aria-hidden />
                </a>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Rules */}
      <section className="bg-surface-2 py-16 sm:py-20">
        <div className="container-x">
          <SectionHeading eyebrow="Before you travel" title="Good to know." />
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {travelRules.map((r) => (
              <div key={r.title} className="rounded-3xl bg-white p-6 shadow-soft">
                <span className="grid size-11 place-items-center rounded-xl bg-go-50 text-go-600"><Icon name={r.icon} className="size-5" /></span>
                <h3 className="mt-4 font-bold text-ink-900">{r.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-text-2">{r.body}</p>
              </div>
            ))}
          </div>
          <p className="mt-8 max-w-3xl text-sm text-muted">
            DoorstepGo helps you book. Trips are run by {interstatePartner.name}. Fares and pickup times are confirmed by the booking desk and may change, especially during festive periods.
          </p>
        </div>
      </section>

      <ServiceCTA
        eyebrow="End of semester?"
        title={<>Reserve your seat <span className="text-gradient-go">before it’s gone.</span></>}
        body="Book early, get picked up at your junction, and travel home in comfort."
        image={images.shuttle[5].src}
        imageAlt={images.shuttle[5].alt}
        whatsappMessage="Hello DoorstepGo, I have a question about interstate travel."
        actions={
          <ButtonLink to="#book" size="lg" iconRight={<ArrowRight className="size-5" aria-hidden />} onClick={(e) => { e.preventDefault(); document.getElementById('book')?.scrollIntoView({ behavior: 'smooth' }); }}>
            Reserve a seat
          </ButtonLink>
        }
      />
    </>
  );
}

/* ---------------- Booking form ---------------- */

function BookingForm({ route, onRouteChange }: { route: InterstateRoute; onRouteChange: (id: string) => void }) {
  const [date, setDate] = useState('');
  const [seats, setSeats] = useState(1);
  const [pickup, setPickup] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});

  const points = pickupPoints[route.region].points;
  const total = route.fare * seats;

  const routeOptions = useMemo(
    () => interstateRoutes.map((r) => ({ value: r.id, label: `${routeLabel(r)} · ${naira(r.fare)}`, group: routeGroups.find((g) => g.value === r.group)!.label })),
    [],
  );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next = {
      date: !date ? 'Choose your travel date' : date < todayISO() ? 'Choose today or a future date' : undefined,
      pickup: !pickup ? 'Choose where we should pick you up' : undefined,
      name: name.trim().length < 2 ? 'Enter your full name' : undefined,
      phone: !phone.trim() ? 'Enter your phone number' : phoneRule()(phone, {}),
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;

    const message = [
      `Hello ${interstatePartner.short}, I'd like to book a seat (via DoorstepGo).`,
      '',
      `Route: ${routeLabel(route)}`,
      `Date: ${formatDate(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}`,
      `Seats: ${seats}`,
      `Pickup: ${pickup}`,
      `Fare: ${naira(route.fare)} x ${seats} = ${naira(total)}`,
      `Name: ${name.trim()}`,
      `Phone: ${phone.trim()}`,
      ...(notes.trim() ? [`Notes: ${notes.trim()}`] : []),
    ].join('\n');

    window.open(interstateWhatsappLink(message), '_blank', 'noopener,noreferrer');
  };

  return (
    <form onSubmit={submit} noValidate className="rounded-3xl bg-white p-6 text-ink-900 shadow-lift sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <Select
          label="Route"
          required
          wrapperClassName="sm:col-span-2"
          value={route.id}
          onChange={(e) => { onRouteChange(e.target.value); setPickup(''); }}
          options={routeOptions}
          icon={<MapPin />}
        />
        <Input label="Travel date" type="date" required min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} error={errors.date} icon={<CalendarDays />} />
        <div>
          <p className="mb-1.5 text-sm font-semibold text-text">Seats</p>
          <Stepper label="seats" value={seats} min={1} max={7} onChange={setSeats} />
        </div>
        <Select
          label="Pickup point"
          required
          wrapperClassName="sm:col-span-2"
          value={pickup}
          onChange={(e) => setPickup(e.target.value)}
          options={points.map((p) => ({ value: p, label: p }))}
          placeholder="Choose a pickup point"
          hint={route.region === 'anambra' ? 'Free pickup anywhere on this list.' : pickupPoints[route.region].label}
          error={errors.pickup}
          icon={<MapPin />}
        />
        <Input label="Full name" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} icon={<User />} />
        <Input label="Phone (WhatsApp)" required type="tel" autoComplete="tel" inputMode="tel" placeholder="0803 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.phone} icon={<Phone />} />
        <Textarea label="Notes" optional wrapperClassName="sm:col-span-2" rows={2} placeholder="Extra luggage, return trip, travelling with friends…" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-surface-2 p-4">
        <div>
          <p className="text-xs font-semibold text-muted">{naira(route.fare)} × {seats} seat{seats > 1 ? 's' : ''}</p>
          <p className="font-display text-2xl font-extrabold tabular-nums" aria-live="polite">{naira(total)}</p>
        </div>
        <Button type="submit" size="lg" iconLeft={<MessageCircle className="size-5" aria-hidden />}>Reserve on WhatsApp</Button>
      </div>
      <p className="mt-3 text-xs text-muted">You pay after the booking desk confirms your seat. Nothing is charged on DoorstepGo.</p>
    </form>
  );
}

/* ---------------- Pickup directory ---------------- */

function PickupDirectory() {
  const [tab, setTab] = useState<Exclude<PickupRegion, 'enugu'>>('anambra');
  const [q, setQ] = useState('');
  const list = pickupPoints[tab].points.filter((p) => p.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <section id="pickups" className="container-x scroll-mt-24 py-16 sm:py-24">
      <SectionHeading eyebrow="Pickup points" title="Where we pick you up." subtitle="Free pickup across Awka and Ifite. In Lagos and Abuja, board at any of these terminals and pickup points." />
      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <Tabs
          value={tab}
          onChange={(v) => { setTab(v); setQ(''); }}
          tabs={(['anambra', 'lagos', 'abuja'] as const).map((k) => ({ value: k, label: pickupPoints[k].label, count: pickupPoints[k].points.length }))}
          className="max-w-full"
        />
        <Input aria-label="Search pickup points" placeholder="Search e.g. Miracle" value={q} onChange={(e) => setQ(e.target.value)} icon={<Search />} wrapperClassName="w-full sm:w-72" />
      </div>
      <ul className="mt-6 flex flex-wrap gap-2" aria-live="polite">
        {list.map((p) => (
          <li key={p} className="rounded-full border border-line bg-white px-4 py-2 text-sm font-medium text-ink-800">{p}</li>
        ))}
        {list.length === 0 && <li className="text-sm text-muted">No pickup point matches “{q}”. Ask the booking desk on WhatsApp.</li>}
      </ul>
    </section>
  );
}

/* ---------------- Charter picker ---------------- */

function CharterPicker() {
  const [vehicle, setVehicle] = useState('Sienna');
  const message = `Hello ${interstatePartner.short}, I'd like to hire a ${vehicle} (via DoorstepGo). Please send me the price and availability.`;
  return (
    <div>
      <p id="charter-l" className="text-sm font-bold text-ink-900">Choose a vehicle</p>
      <div role="radiogroup" aria-labelledby="charter-l" className="mt-3 flex flex-wrap gap-2">
        {charterVehicles.map((v) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={vehicle === v}
            onClick={() => setVehicle(v)}
            className={cn('inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition', vehicle === v ? 'border-go-500 bg-go-500 text-white shadow-glow-go' : 'border-line bg-white text-ink-800 hover:border-brand-300')}
          >
            <Car className="size-4" aria-hidden />{v}
          </button>
        ))}
      </div>
      <ExternalButton href={interstateWhatsappLink(message)} target="_blank" rel="noopener noreferrer" className="mt-6" size="lg" iconLeft={<MessageCircle className="size-5" aria-hidden />}>
        Ask for a {vehicle} price
      </ExternalButton>
    </div>
  );
}
