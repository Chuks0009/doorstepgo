/* eslint-disable @typescript-eslint/no-explicit-any -- rows come from untyped Supabase tables and are mapped per collection */
/* =====================================================================
   LIVE COLLECTIONS
   Loads the signed-in user's records from Lovable Cloud and keeps them
   current with realtime change events. Row-level security decides what
   each person receives: customers get their own records, staff get all.
   Components read these through the hooks in hooks/useData.ts.
   ===================================================================== */
import { useSyncExternalStore } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { AppNotification, Driver, PaymentRecord, User } from '@/types';
import { KEYS, storage } from './storage';
import { supabase } from './supabase';

type Row = Record<string, any>;

/** Rows that keep the domain object in a `data` column. */
export const fromDataRow = <T,>(row: Row): T =>
  ({
    ...(row.data ?? {}),
    id: row.id,
    reference: row.reference,
    userId: row.user_id ?? undefined,
    status: row.status,
    createdAt: row.created_at,
    ...(row.payment_status ? { paymentStatus: row.payment_status } : {}),
    ...(row.stage ? { stage: row.stage } : {}),
    ...(row.delivery_code !== undefined ? { deliveryCode: row.delivery_code } : {}),
  }) as T;

const fromNotification = (r: Row): AppNotification => ({
  id: r.id, type: r.type, title: r.title, body: r.body, createdAt: r.created_at, read: r.read,
  channels: r.channels ?? ['in_app'], link: r.link ?? undefined, reference: r.reference ?? undefined,
});

const fromPayment = (r: Row): PaymentRecord => ({
  id: r.id, reference: r.reference, bookingReference: r.booking_reference, amount: Number(r.amount), method: r.method,
  status: r.status, createdAt: r.created_at, description: r.description, userId: r.user_id ?? undefined,
});

export const fromDriver = (r: Row): Driver => ({
  id: r.id, name: r.name, phone: r.phone, vehicle: r.vehicle, plate: r.plate, kind: r.kind, areaId: r.area_id ?? undefined,
  status: r.status, rating: Number(r.rating), trips: r.trips, avatar: r.avatar ?? undefined, active: r.active, createdAt: r.created_at,
});

export const fromProfile = (r: Row): User => ({
  id: r.id, name: r.name, email: r.email, phone: r.phone, role: r.role, username: r.username ?? undefined, avatar: r.avatar ?? undefined,
  memberSince: r.member_since, loyaltyPoints: r.loyalty_points, referralCode: r.referral_code ?? '',
  savedAddresses: r.saved_addresses ?? [], favouriteServices: r.favourite_services ?? [],
  preferences: r.preferences ?? { sms: true, email: true, push: true, whatsapp: true, marketing: false },
});

interface CollectionDef { key: string; table: string; map: (r: Row) => any; staffOnly?: boolean; order?: string }

const COLLECTIONS: CollectionDef[] = [
  { key: KEYS.bookings, table: 'bookings', map: fromDataRow },
  { key: KEYS.deliveries, table: 'deliveries', map: fromDataRow },
  { key: KEYS.marketOrders, table: 'market_orders', map: fromDataRow },
  { key: KEYS.notifications, table: 'notifications', map: fromNotification },
  { key: KEYS.payments, table: 'payments', map: fromPayment },
  { key: KEYS.quotes, table: 'quotes', map: fromDataRow },
  { key: KEYS.messages, table: 'contact_messages', map: fromDataRow },
  { key: KEYS.complaints, table: 'complaints', map: fromDataRow },
  { key: KEYS.merchants, table: 'merchants', map: fromDataRow, staffOnly: true },
  { key: KEYS.drivers, table: 'drivers', map: fromDriver, staffOnly: true },
];

const PAGE = 1000;

/* ---------- Local cache helpers used by services after a write ---------- */
export function upsertLocal<T extends { id: string }>(key: string, item: T) {
  const list = storage.get<T[]>(key, []);
  const i = list.findIndex((x) => x.id === item.id);
  storage.setMemory(key, i === -1 ? [item, ...list] : list.map((x) => (x.id === item.id ? item : x)));
}
export function removeLocal(key: string, id: string) {
  storage.setMemory(key, storage.get<{ id: string }[]>(key, []).filter((x) => x.id !== id));
}

/* ---------- Sync state ---------- */
type SyncState = 'idle' | 'loading' | 'ready' | 'error';
let state: SyncState = 'idle';
const stateListeners = new Set<() => void>();
const setState = (s: SyncState) => {
  state = s;
  stateListeners.forEach((fn) => fn());
};
export const useSyncState = () =>
  useSyncExternalStore(
    (cb) => {
      stateListeners.add(cb);
      return () => stateListeners.delete(cb);
    },
    () => state,
  );

let channel: RealtimeChannel | null = null;
let activeUser: string | null = null;
let generation = 0;

async function loadAll(defs: CollectionDef[], gen: number) {
  await Promise.all(
    defs.map(async (d) => {
      const { data, error } = await supabase.from(d.table).select('*').order('created_at', { ascending: false }).limit(PAGE);
      if (gen !== generation) return;
      if (error) throw error;
      storage.setMemory(d.key, (data ?? []).map(d.map));
    }),
  );
}

/** Start loading + listening for a signed-in user. Safe to call repeatedly. */
export async function startSync(user: User) {
  if (activeUser === user.id && state !== 'error') return;
  stopSync();
  activeUser = user.id;
  const gen = ++generation;
  const staff = user.role === 'admin' || user.role === 'dispatcher';
  const defs = COLLECTIONS.filter((d) => staff || !d.staffOnly);
  setState('loading');

  // Subscribe first so nothing that changes during the initial load is missed.
  channel = supabase.channel(`live:${user.id}:${gen}`);
  for (const d of defs) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table: d.table }, (payload) => {
      if (gen !== generation) return;
      if (payload.eventType === 'DELETE') {
        const id = (payload.old as Row)?.id;
        if (id) removeLocal(d.key, id);
      } else {
        upsertLocal(d.key, d.map(payload.new as Row));
      }
    });
  }
  // The signed-in user's own profile (role, points, addresses) also updates live.
  channel.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${user.id}` }, (payload) => {
    if (gen === generation) storage.setMemory(KEYS.profile, fromProfile(payload.new as Row));
  });
  channel.subscribe();

  try {
    await loadAll(defs, gen);
    if (gen === generation) setState('ready');
  } catch (err) {
    console.error('[DoorstepGo] initial load failed', err);
    if (gen === generation) setState('error');
  }
}

/** Stop listening and forget everything loaded for the previous user. */
export function stopSync() {
  generation++;
  activeUser = null;
  if (channel) void supabase.removeChannel(channel);
  channel = null;
  for (const d of COLLECTIONS) storage.setMemory(d.key, []);
  setState('idle');
}

/** Retry after a failed initial load. */
export function retrySync(user: User) {
  activeUser = null;
  return startSync(user);
}
