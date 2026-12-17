/* =====================================================================
   Admin console helpers — every figure here is derived from the live
   records (bookings, deliveries, quotes, drivers) loaded from the backend.
   ===================================================================== */
import type { BookingStatus, DeliveryBooking, DeliveryStage, Driver, Merchant, QuoteRequest, RideBooking, RideKind } from '@/types';
import type { ContactMessage } from '@/services/api';
import { deliveryStages } from '@/config/stages';
import { DEFAULT_CITY, findCity, findJunction } from '@/config/locations';
import type { LocationPoint } from '@/types';
import { addDays, todayISO } from '@/utils';

/* ---------- Series (validated categorical order: blue, orange, teal, violet) ---------- */
export type SeriesKey = 'motorcycle' | 'tricycle' | 'delivery' | 'shuttle';
export interface SeriesDef { key: SeriesKey; label: string; color: string }
export const SERIES: SeriesDef[] = [
  { key: 'motorcycle', label: 'Motorcycle', color: '#1F5FE6' },
  { key: 'tricycle', label: 'Tricycle', color: '#FF6A13' },
  { key: 'delivery', label: 'Delivery', color: '#0EA5A4' },
  { key: 'shuttle', label: 'Shuttle', color: '#8B5CF6' },
];
export const seriesColor = Object.fromEntries(SERIES.map((s) => [s.key, s.color])) as Record<SeriesKey, string>;
export const kindLabel: Record<RideKind, string> = { motorcycle: 'Motorcycle', tricycle: 'Tricycle', shuttle: 'Shuttle' };

/** Sequential ramp (brand blue, light → dark) for heatmaps. */
export const BLUE_RAMP = ['#eef4ff', '#dbe7ff', '#bdd3ff', '#8fb4ff', '#5b8eff', '#2f7bff', '#1747c9', '#142f78'];

const zero = (): Record<SeriesKey, number> => ({ motorcycle: 0, tricycle: 0, delivery: 0, shuttle: 0 });

const dayOf = (iso: string) => iso.slice(0, 10);

/** Bookings created per day for the last `days` days. */
export function dailyVolume(bookings: RideBooking[], deliveries: DeliveryBooking[], days = 14) {
  const today = todayISO();
  return Array.from({ length: days }, (_, i) => {
    const iso = addDays(today, i - days + 1);
    const values = zero();
    bookings.forEach((b) => dayOf(b.createdAt) === iso && (values[b.kind] += 1));
    deliveries.forEach((d) => dayOf(d.createdAt) === iso && (values.delivery += 1));
    return { iso, values };
  });
}

/** Booked value by service over the last 30 days (estimated fares of non-cancelled jobs). */
export function revenueByService(bookings: RideBooking[], deliveries: DeliveryBooking[]) {
  const since = addDays(todayISO(), -29);
  const totals = zero();
  bookings.filter((b) => b.status !== 'cancelled' && dayOf(b.createdAt) >= since).forEach((b) => (totals[b.kind] += b.fare.total));
  deliveries.filter((d) => d.status !== 'cancelled' && dayOf(d.createdAt) >= since).forEach((d) => (totals.delivery += d.fare.total));
  return totals;
}

/** Area of a location point inside the launch city (explicit area or junction lookup). */
export const areaIdOf = (p: LocationPoint) => (p.cityId === DEFAULT_CITY ? p.areaId ?? findJunction(p.cityId, p.junctionId)?.area.id : undefined);

/** Service mix by Awka area (pickups created in the last 7 days). */
export function mixByArea(bookings: RideBooking[], deliveries: DeliveryBooking[]) {
  const since = addDays(todayISO(), -6);
  return (findCity(DEFAULT_CITY)?.areas ?? []).map((a) => {
    const values = zero();
    bookings.filter((b) => areaIdOf(b.pickup) === a.id && dayOf(b.createdAt) >= since).forEach((b) => (values[b.kind] += 1));
    deliveries.forEach((d) => areaIdOf(d.pickup) === a.id && dayOf(d.createdAt) >= since && (values.delivery += 1));
    return { id: a.id, label: a.name, values };
  });
}

/** 7×24 demand heatmap (Mon..Sun × 00..23) from scheduled trip times. */
export function hourlyDemand(bookings: RideBooking[], deliveries: DeliveryBooking[]) {
  const grid = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
  const add = (iso: string, time: string) => {
    const d = (new Date(iso + 'T12:00:00').getDay() + 6) % 7;
    const h = Number(time.slice(0, 2));
    if (grid[d]?.[h] !== undefined) grid[d][h] += 1;
  };
  bookings.forEach((b) => add(b.date, b.time));
  deliveries.forEach((d) => add(d.date, d.time));
  return grid;
}

/** Daily counts for the last `n` days from a list of timestamps (for sparklines). */
export function dailySeries(dates: string[], n = 14, weights?: number[]) {
  const today = todayISO();
  const days = Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
  const out = days.map(() => 0);
  dates.forEach((iso, i) => {
    const idx = days.indexOf(dayOf(iso));
    if (idx !== -1) out[idx] += weights ? weights[i] : 1;
  });
  return out;
}

export const pctDelta = (series: number[]) => {
  const a = series[series.length - 2] ?? 0;
  const b = series[series.length - 1] ?? 0;
  return a === 0 ? 0 : ((b - a) / a) * 100;
};

/* ---------- Riders ---------- */
export type RiderStatus = 'available' | 'on_trip' | 'offline';
const ACTIVE_RIDE: BookingStatus[] = ['driver_assigned', 'driver_arriving', 'in_progress'];

/** Jobs currently assigned to a rider. */
export function activeJobs(d: Driver, bookings: RideBooking[], deliveries: DeliveryBooking[]) {
  return (
    bookings.filter((b) => b.driver?.id === d.id && ACTIVE_RIDE.includes(b.status)).length +
    deliveries.filter((x) => x.rider?.id === d.id && x.stage !== 'delivered' && x.status !== 'cancelled' && x.stage !== 'received').length
  );
}

/** On a trip if any job is in progress, otherwise the status the team set. */
export function riderStatus(d: Driver, bookings: RideBooking[], deliveries: DeliveryBooking[]): RiderStatus {
  if (activeJobs(d, bookings, deliveries) > 0) return 'on_trip';
  return d.status === 'available' ? 'available' : 'offline';
}

/** Trips completed per week for the last n weeks. */
export function riderWeekly(d: Driver, bookings: RideBooking[], deliveries: DeliveryBooking[], n = 12) {
  const out = Array.from({ length: n }, () => 0);
  const nowMs = Date.now();
  const add = (iso: string) => {
    const w = Math.floor((nowMs - new Date(iso).getTime()) / (7 * 864e5));
    if (w >= 0 && w < n) out[n - 1 - w] += 1;
  };
  bookings.forEach((b) => b.driver?.id === d.id && b.status === 'completed' && add(b.createdAt));
  deliveries.forEach((x) => x.rider?.id === d.id && x.stage === 'delivered' && add(x.createdAt));
  return out;
}

/* ---------- Deliveries: stage, ETA & delay heuristics ---------- */
export const stageIndex = (s: DeliveryStage) => deliveryStages.findIndex((x) => x.key === s);
export const stageLabel = (s: DeliveryStage) => deliveryStages.find((x) => x.key === s)?.label ?? s;
const WINDOW_MIN: Record<DeliveryBooking['urgency'], number> = { express: 90, same_day: 420, standard: 240, scheduled: 180 };

export function deliveryEta(d: DeliveryBooking, now = Date.now()) {
  const idx = stageIndex(d.stage);
  const remaining = deliveryStages.length - 1 - idx;
  const scheduled = new Date(`${d.date}T${d.time}:00`).getTime();
  const due = scheduled + WINDOW_MIN[d.urgency] * 60_000;
  const etaMin = remaining * 11;
  const open = d.stage !== 'delivered' && d.status !== 'cancelled';
  const upcoming = scheduled > now;
  const projected = Math.max(now, scheduled) + etaMin * 60_000;
  const late = open && !upcoming && projected > due;
  return { idx, etaMin, due, upcoming, open, late, lateBy: Math.max(0, Math.round((projected - due) / 60_000)), progress: idx / (deliveryStages.length - 1) };
}

/* ---------- Bookings ---------- */
export const needsApproval = (b: RideBooking) => b.status === 'modification_requested' || b.status === 'cancellation_requested';
export const isUnassigned = (b: RideBooking) => !b.driver && ['pending', 'confirmed', 'modification_requested'].includes(b.status);

/* ---------- Activity feed ---------- */
export interface ActivityItem { id: string; at: string; tone: 'brand' | 'go' | 'ok' | 'warn' | 'crit'; title: string; meta: string; to?: string }

export function buildActivity({ bookings, deliveries, quotes, messages, merchants }: { bookings: RideBooking[]; deliveries: DeliveryBooking[]; quotes: QuoteRequest[]; messages: ContactMessage[]; merchants: Merchant[] }): ActivityItem[] {
  const items: ActivityItem[] = [];
  bookings.forEach((b) =>
    b.timeline.forEach((t) => t.done && t.at && items.push({ id: `${b.id}-${t.key}`, at: t.at, tone: t.key === 'r4' ? 'ok' : 'brand', title: `${t.label}`, meta: `${b.reference} · ${kindLabel[b.kind]}`, to: '/admin/bookings' })),
  );
  deliveries.forEach((d) =>
    d.timeline.forEach((t) => t.done && t.at && items.push({ id: `${d.id}-${t.key}`, at: t.at, tone: t.key === 'delivered' ? 'ok' : 'go', title: t.label, meta: `${d.reference} · ${d.packageCategory}`, to: '/admin/dispatch' })),
  );
  quotes.forEach((q) => items.push({ id: `q-${q.id}`, at: q.createdAt, tone: 'warn', title: `Quote request from ${q.fullName}`, meta: `${q.reference} · ${q.serviceCategory}`, to: '/admin/quotes' }));
  messages.forEach((m) => items.push({ id: `m-${m.id}`, at: m.createdAt, tone: m.status === 'open' ? 'crit' : 'ok', title: `Support: ${m.subject}`, meta: `${m.reference} · ${m.name}`, to: '/admin/support' }));
  merchants.forEach((m) => items.push({ id: `mc-${m.id}`, at: m.createdAt, tone: 'brand', title: `Merchant ${m.status === 'lead' ? 'lead' : 'record'}: ${m.businessName}`, meta: `${m.industry}`, to: '/admin/merchants' }));
  return items.filter((i) => new Date(i.at).getTime() <= Date.now() + 60_000).sort((a, b) => b.at.localeCompare(a.at));
}

/* ---------- Misc ---------- */
export const fmtInt = (n: number) => new Intl.NumberFormat('en-NG').format(Math.round(n));
export const telHref = (phone: string) => `tel:${phone.replace(/\s+/g, '')}`;
/** wa.me link for a Nigerian local number (0803… → 234803…). */
export const customerWhatsapp = (phone: string, message: string) => {
  const digits = phone.replace(/\D/g, '');
  const intl = digits.startsWith('0') ? `234${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`;
};
