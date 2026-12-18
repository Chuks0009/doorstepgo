/* =====================================================================
   ADMIN-EDITABLE PRICES
   ---------------------------------------------------------------------
   The built-in prices live in config/pricing.ts, data/services.ts,
   data/market.ts and config/interstate.ts. Admins change them from
   /admin/pricing; the changes are saved in Lovable Cloud (app_settings,
   key "prices") as { fieldKey: value } and applied over the built-in
   values when the app loads, so every page and fare estimate uses them.
   The last prices seen are cached on the device so the first paint
   already shows them.
   ===================================================================== */
import { useSyncExternalStore } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { pricing, sizeOptions } from '@/config/pricing';
import { allTiers, deliveryCategories, serviceOverview } from '@/data/services';
import { MARKET_DEFAULT_DELIVERY_FEE, MARKET_MIN_ORDER, marketCategories, marketDeliveryFees, marketProducts, setMarketLimits } from '@/data/market';
import { interstateRoutes } from '@/config/interstate';
import { findArea, DEFAULT_CITY } from '@/config/locations';

/** naira: ₦ amount · percent: stored as a fraction (0.03 = 3%) · multiplier: ×1.25 · count: plain number. */
export type PriceKind = 'naira' | 'percent' | 'multiplier' | 'count';
export type PriceGroup = 'rides' | 'delivery' | 'fees' | 'market' | 'interstate';

export interface PriceField {
  key: string;
  group: PriceGroup;
  /** Heading the field is listed under on the admin page. */
  section: string;
  label: string;
  kind: PriceKind;
  /** Blank allowed (e.g. no "was" price). */
  optional?: boolean;
  hint?: string;
  get: () => number | undefined;
  set: (v: number | undefined) => void;
  /** Built-in value, captured before any saved prices are applied. */
  defaultValue: number | undefined;
}

export type PriceOverrides = Record<string, number | null>;

const fields: PriceField[] = [];
function add(f: Omit<PriceField, 'defaultValue'>) {
  fields.push({ ...f, defaultValue: f.get() });
}

/* ---------- Rides: per-tier fares ---------- */
const kindName = { motorcycle: 'Motorcycle', tricycle: 'Tricycle (keke)', shuttle: 'Shuttle' } as const;
for (const t of allTiers) {
  const section = `${kindName[t.kind as keyof typeof kindName] ?? t.kind} — ${t.name}`;
  add({ key: `tier.${t.id}.baseFare`, group: 'rides', section, label: 'Base fare', kind: 'naira', get: () => t.baseFare, set: (v) => (t.baseFare = v ?? 0) });
  add({ key: `tier.${t.id}.perKm`, group: 'rides', section, label: 'Per km', kind: 'naira', get: () => t.perKm, set: (v) => (t.perKm = v ?? 0) });
  if (t.perMin !== undefined) add({ key: `tier.${t.id}.perMin`, group: 'rides', section, label: 'Per minute', kind: 'naira', get: () => t.perMin, set: (v) => (t.perMin = v ?? 0) });
  add({ key: `tier.${t.id}.minFare`, group: 'rides', section, label: 'Minimum fare', kind: 'naira', hint: 'Also shown as the “from” price', get: () => t.minFare, set: (v) => (t.minFare = v ?? 0) });
  add({ key: `tier.${t.id}.multiplier`, group: 'rides', section, label: 'Tier multiplier', kind: 'multiplier', get: () => t.multiplier, set: (v) => (t.multiplier = v ?? 1) });
}
for (const s of serviceOverview) {
  add({ key: `service.${s.kind}.from`, group: 'rides', section: '“From” prices on service cards', label: s.title, kind: 'naira', get: () => s.from, set: (v) => (s.from = v ?? 0) });
}
const r = pricing.ride;
add({ key: 'ride.multiStopFee', group: 'rides', section: 'Ride extras', label: 'Each extra stop', kind: 'naira', get: () => r.multiStopFee, set: (v) => (r.multiStopFee = v ?? 0) });
add({ key: 'ride.extraPassengerRate', group: 'rides', section: 'Ride extras', label: 'Extra keke passenger', kind: 'percent', hint: 'Of the distance fare, per extra passenger', get: () => r.extraPassengerRate, set: (v) => (r.extraPassengerRate = v ?? 0) });
add({ key: 'ride.returnTripMultiplier', group: 'rides', section: 'Ride extras', label: 'Return trip', kind: 'multiplier', hint: '×2 would be two full one-way fares', get: () => r.returnTripMultiplier, set: (v) => (r.returnTripMultiplier = v ?? 2) });
add({ key: 'ride.intercityPerKm', group: 'rides', section: 'Ride extras', label: 'Intercity per km', kind: 'naira', hint: `Trips longer than ${r.intercityThresholdKm} km`, get: () => r.intercityPerKm, set: (v) => (r.intercityPerKm = v ?? 0) });

/* ---------- Delivery ---------- */
const d = pricing.delivery;
add({ key: 'delivery.base', group: 'delivery', section: 'Delivery fare', label: 'Pickup & base', kind: 'naira', get: () => d.base, set: (v) => (d.base = v ?? 0) });
add({ key: 'delivery.perKm', group: 'delivery', section: 'Delivery fare', label: 'Per km', kind: 'naira', get: () => d.perKm, set: (v) => (d.perKm = v ?? 0) });
add({ key: 'delivery.perExtraKg', group: 'delivery', section: 'Delivery fare', label: 'Per kg above free weight', kind: 'naira', hint: `First ${d.freeWeightKg} kg free`, get: () => d.perExtraKg, set: (v) => (d.perExtraKg = v ?? 0) });
add({ key: 'delivery.extraPackageRate', group: 'delivery', section: 'Delivery fare', label: 'Each extra package', kind: 'percent', get: () => d.extraPackageRate, set: (v) => (d.extraPackageRate = v ?? 0) });
add({ key: 'delivery.extraDropFee', group: 'delivery', section: 'Delivery fare', label: 'Each extra drop-off', kind: 'naira', get: () => d.extraDropFee, set: (v) => (d.extraDropFee = v ?? 0) });
add({ key: 'delivery.marketPickupFee', group: 'delivery', section: 'Market runs', label: 'Market pickup service', kind: 'naira', get: () => d.marketPickupFee, set: (v) => (d.marketPickupFee = v ?? 0) });
add({ key: 'delivery.marketPurchaseAssistFee', group: 'delivery', section: 'Market runs', label: 'Purchase assistance', kind: 'naira', get: () => d.marketPurchaseAssistFee, set: (v) => (d.marketPurchaseAssistFee = v ?? 0) });
for (const s of sizeOptions) {
  add({ key: `delivery.size.${s.id}`, group: 'delivery', section: 'Package size', label: s.label, kind: 'multiplier', get: () => d.sizeMultiplier[s.id], set: (v) => (d.sizeMultiplier[s.id] = v ?? 1) });
}
for (const [id, u] of Object.entries(d.urgency)) {
  add({ key: `delivery.urgency.${id}`, group: 'delivery', section: 'Speed', label: u.label, kind: 'multiplier', get: () => u.multiplier, set: (v) => (u.multiplier = v ?? 1) });
}
for (const [id, h] of Object.entries(d.handling)) {
  add({ key: `delivery.handling.${id}`, group: 'delivery', section: 'Handling add-ons', label: h.label, kind: 'naira', get: () => h.fee, set: (v) => (h.fee = v ?? 0) });
}
for (const c of deliveryCategories) {
  add({ key: `delivery.from.${c.id}`, group: 'delivery', section: '“From” prices on delivery cards', label: c.name, kind: 'naira', get: () => c.fromPrice, set: (v) => (c.fromPrice = v ?? 0) });
}

/* ---------- Fees & surcharges (all bookings) ---------- */
add({ key: 'fees.bookingFee', group: 'fees', section: 'Platform fees', label: 'Booking fee', kind: 'naira', get: () => pricing.bookingFee, set: (v) => (pricing.bookingFee = v ?? 0) });
add({ key: 'fees.serviceChargeRate', group: 'fees', section: 'Platform fees', label: 'Service charge', kind: 'percent', get: () => pricing.serviceChargeRate, set: (v) => (pricing.serviceChargeRate = v ?? 0) });
add({ key: 'fees.serviceChargeMin', group: 'fees', section: 'Platform fees', label: 'Minimum service charge', kind: 'naira', get: () => pricing.serviceChargeMin, set: (v) => (pricing.serviceChargeMin = v ?? 0) });
add({ key: 'fees.roundTo', group: 'fees', section: 'Platform fees', label: 'Round totals to nearest', kind: 'naira', get: () => pricing.roundTo, set: (v) => (pricing.roundTo = Math.max(1, v ?? 1)) });
add({ key: 'fees.nightRate', group: 'fees', section: 'Surcharges', label: 'Night (10 PM – 5 AM)', kind: 'percent', get: () => pricing.surcharges.night.rate, set: (v) => (pricing.surcharges.night.rate = v ?? 0) });
add({ key: 'fees.peakRate', group: 'fees', section: 'Surcharges', label: 'Peak hours (7–9 AM, 5–8 PM)', kind: 'percent', get: () => pricing.surcharges.peak.rate, set: (v) => (pricing.surcharges.peak.rate = v ?? 0) });
add({ key: 'fees.lateCancelFee', group: 'fees', section: 'Cancellation', label: 'Late cancellation fee', kind: 'naira', get: () => pricing.cancellation.lateFee, set: (v) => (pricing.cancellation.lateFee = v ?? 0) });
add({ key: 'fees.freeCancelMinutes', group: 'fees', section: 'Cancellation', label: 'Free cancellation window (minutes)', kind: 'count', get: () => pricing.cancellation.freeWindowMinutes, set: (v) => (pricing.cancellation.freeWindowMinutes = v ?? 0) });

/* ---------- Marketplace ---------- */
const catName = Object.fromEntries(marketCategories.map((c) => [c.id, `${c.emoji} ${c.name}`])) as Record<string, string>;
add({ key: 'market.minOrder', group: 'market', section: 'Orders & delivery', label: 'Minimum order', kind: 'naira', get: () => MARKET_MIN_ORDER, set: (v) => setMarketLimits({ minOrder: v ?? 0 }) });
add({ key: 'market.defaultDeliveryFee', group: 'market', section: 'Orders & delivery', label: 'Delivery fee — other areas', kind: 'naira', get: () => MARKET_DEFAULT_DELIVERY_FEE, set: (v) => setMarketLimits({ defaultFee: v ?? 0 }) });
for (const areaId of Object.keys(marketDeliveryFees)) {
  add({ key: `market.deliveryFee.${areaId}`, group: 'market', section: 'Orders & delivery', label: `Delivery fee — ${findArea(DEFAULT_CITY, areaId)?.name ?? areaId}`, kind: 'naira', get: () => marketDeliveryFees[areaId], set: (v) => (marketDeliveryFees[areaId] = v ?? 0) });
}
for (const p of marketProducts) {
  add({ key: `product.${p.id}`, group: 'market', section: catName[p.category] ?? p.category, label: `${p.emoji} ${p.name}`, hint: p.unit, kind: 'naira', get: () => p.price, set: (v) => (p.price = v ?? 0) });
}

/* ---------- Interstate ---------- */
for (const rt of interstateRoutes) {
  const section = rt.group === 'outbound' ? 'Leaving Awka' : rt.group === 'return' ? 'Back to school' : 'Other routes';
  const label = `${rt.from} → ${rt.to}`;
  add({ key: `interstate.${rt.id}.fare`, group: 'interstate', section, label, kind: 'naira', get: () => rt.fare, set: (v) => (rt.fare = v ?? 0) });
  add({ key: `interstate.${rt.id}.oldFare`, group: 'interstate', section, label: `${label} — was`, kind: 'naira', optional: true, hint: 'Shown struck through. Leave blank for none.', get: () => rt.oldFare, set: (v) => (rt.oldFare = v) });
}

export const priceFields: readonly PriceField[] = fields;
const byKey = new Map(fields.map((f) => [f.key, f]));

/* ---------- Applying & change notification ---------- */
const CACHE_KEY = 'dsg:prices';
let current: PriceOverrides = {};
let version = 0;
const listeners = new Set<() => void>();

function apply(next: PriceOverrides) {
  for (const f of fields) {
    const has = Object.prototype.hasOwnProperty.call(next, f.key);
    const v = has ? next[f.key] : f.defaultValue;
    f.set(v === null ? undefined : v);
  }
  current = { ...next };
  version++;
  listeners.forEach((l) => l());
}

const sanitize = (raw: unknown): PriceOverrides => {
  const out: PriceOverrides = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const f = byKey.get(k);
    if (!f) continue; // field removed from the catalogue
    if (v === null && f.optional) out[k] = null;
    else if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = v;
  }
  return out;
};

export const getPriceOverrides = () => current;

/** Re-render when prices change. Returns a counter that increments each time. */
export function usePriceVersion() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    () => version,
    () => version,
  );
}

/* ---------- Loading & saving ---------- */
const TABLE = 'app_settings';
const ROW_KEY = 'prices';

// Last prices seen on this device: apply before the first render.
if (typeof window !== 'undefined') {
  try {
    const cached = window.localStorage.getItem(CACHE_KEY);
    if (cached) apply(sanitize(JSON.parse(cached)));
  } catch {
    /* ignore */
  }
}

let loading: Promise<void> | null = null;
/** Fetch the latest prices (public; no sign-in needed). */
export function loadPrices(): Promise<void> {
  loading ??= (async () => {
    const { data, error } = await supabase.from(TABLE as never).select('value').eq('key', ROW_KEY).maybeSingle();
    if (error) {
      console.warn('Loading prices failed; using built-in prices.', error.message);
      return;
    }
    const next = sanitize((data as { value?: unknown } | null)?.value);
    try {
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    if (JSON.stringify(next) !== JSON.stringify(current)) apply(next);
  })().finally(() => {
    loading = null;
  });
  return loading;
}

/** Admin: save the full set of changed prices. Values equal to the built-in price are dropped. */
export async function savePrices(next: PriceOverrides): Promise<{ ok: true } | { ok: false; error: string }> {
  const clean = sanitize(next);
  for (const [k, v] of Object.entries(clean)) {
    const def = byKey.get(k)?.defaultValue;
    if ((v === null ? undefined : v) === def) delete clean[k];
  }
  const { error } = await supabase.from(TABLE as never).upsert({ key: ROW_KEY, value: clean, updated_at: new Date().toISOString() } as never, { onConflict: 'key' } as never);
  if (error) {
    if (/does not exist|schema cache|relation/i.test(error.message)) return { ok: false, error: 'The price settings table has not been created in Lovable Cloud yet.' };
    if (/row-level security|permission/i.test(error.message)) return { ok: false, error: 'Only admins can change prices.' };
    return { ok: false, error: error.message };
  }
  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(clean));
  } catch {
    /* ignore */
  }
  apply(clean);
  return { ok: true };
}
