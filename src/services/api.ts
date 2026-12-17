/* =====================================================================
   API LAYER — Lovable Cloud (Supabase)
   ---------------------------------------------------------------------
   Reads come from the live collections (services/live.ts), which are
   loaded per user and kept current by realtime events. Writes go to the
   database; the local copy is updated straight away and then confirmed
   by the realtime echo. Status notifications are written by database
   triggers, so every device sees them at the same time.
   ===================================================================== */
import type {
  AppNotification, BookingStatus, DeliveryBooking, DeliveryStage, Driver, Merchant, PaymentMethodKind,
  PaymentRecord, QuoteRequest, Role, RideBooking, SavedAddress, ServiceResult, User,
} from '@/types';
import { KEYS, storage } from './storage';
import { fromDataRow, fromDriver, fromProfile, removeLocal, upsertLocal } from './live';
import { friendlyError, supabase } from './supabase';
import { deliveryStages } from '@/config/stages';
import { deliveryCode, makeReference, uid } from '@/utils';

const now = () => new Date().toISOString();
const list = <T,>(key: string) => storage.get<T[]>(key, []);
const byIdOrRef = <T extends { id: string; reference: string }>(key: string, idOrRef: string) => {
  const q = idOrRef.trim().toLowerCase();
  return list<T>(key).find((x) => x.id === idOrRef || x.reference.toLowerCase() === q);
};

/* ---------- Write error reporting ---------- */
export const WRITE_ERROR_EVENT = 'dsg:write-error';
function reportWriteError(err: unknown) {
  console.error('[DoorstepGo] write failed', err);
  window.dispatchEvent(new CustomEvent(WRITE_ERROR_EVENT, { detail: friendlyError(err, 'Your change could not be saved.') }));
}

/** Split a domain object into the row shape used by data-backed tables. */
function toRow<T extends { id: string; reference: string; userId?: string; status?: string; createdAt?: string }>(obj: T, extra: Record<string, unknown> = {}) {
  const { id, reference, userId, createdAt, ...data } = obj;
  void createdAt;
  return { id, reference, user_id: userId ?? null, status: obj.status, data, ...extra };
}

/** Optimistically apply a patch to a cached record and persist it. */
function patchRecord<T extends { id: string; reference: string; userId?: string; status?: string }>(
  key: string, table: string, id: string, patch: Partial<T>, columns: (next: T) => Record<string, unknown> = () => ({}),
): T | undefined {
  const prev = list<T>(key).find((x) => x.id === id);
  if (!prev) return undefined;
  const next = { ...prev, ...patch } as T;
  upsertLocal(key, next);
  const row = toRow(next, columns(next));
  void supabase
    .from(table)
    .update({ status: row.status, data: row.data, ...columns(next) })
    .eq('id', id)
    .then(({ error }) => {
      if (error) {
        upsertLocal(key, prev);
        reportWriteError(error);
      }
    });
  return next;
}

/* ---------- Current user ---------- */
const currentUser = () => storage.get<User | null>(KEYS.profile, null);
const isStaffRole = (r?: Role) => r === 'admin' || r === 'dispatcher';

/* ---------- Notifications ---------- */
export const notificationService = {
  list: () => list<AppNotification>(KEYS.notifications),
  markRead(id: string) {
    const n = list<AppNotification>(KEYS.notifications).find((x) => x.id === id);
    if (!n || n.read) return;
    upsertLocal(KEYS.notifications, { ...n, read: true });
    void supabase.from('notifications').update({ read: true }).eq('id', id).then(({ error }) => error && reportWriteError(error));
  },
  markAllRead() {
    const unread = list<AppNotification>(KEYS.notifications).filter((x) => !x.read);
    if (!unread.length) return;
    storage.setMemory(KEYS.notifications, list<AppNotification>(KEYS.notifications).map((x) => ({ ...x, read: true })));
    void supabase.from('notifications').update({ read: true }).in('id', unread.map((x) => x.id)).then(({ error }) => error && reportWriteError(error));
  },
  remove(id: string) {
    removeLocal(KEYS.notifications, id);
    void supabase.from('notifications').delete().eq('id', id).then(({ error }) => error && reportWriteError(error));
  },
  clear() {
    const ids = list<AppNotification>(KEYS.notifications).map((x) => x.id);
    storage.setMemory(KEYS.notifications, []);
    if (ids.length) void supabase.from('notifications').delete().in('id', ids).then(({ error }) => error && reportWriteError(error));
  },
  /** Staff: send an in-app message to a customer. */
  async send(userId: string, n: Pick<AppNotification, 'type' | 'title' | 'body'> & { link?: string; reference?: string }) {
    const { error } = await supabase.from('notifications').insert({ user_id: userId, ...n });
    if (error) reportWriteError(error);
  },
};

/** Public lookup by reference (works for guests; delivery codes are never exposed). */
async function trackReference<T>(kind: 'booking' | 'delivery' | 'market', ref: string): Promise<T | undefined> {
  const { data, error } = await supabase.rpc('track_reference', { p_kind: kind, p_reference: ref.trim() });
  if (error) throw new Error(friendlyError(error));
  return (data ?? undefined) as T | undefined;
}

/* ---------- Rides ---------- */
const RIDE_STEPS: { status: BookingStatus; label: string }[] = [
  { status: 'pending', label: 'Booking received' },
  { status: 'driver_assigned', label: 'Driver assigned' },
  { status: 'driver_arriving', label: 'Driver arriving' },
  { status: 'in_progress', label: 'Trip started' },
  { status: 'completed', label: 'Trip completed' },
];

const rideColumns = (b: RideBooking) => ({ payment_status: b.paymentStatus });

export const bookingService = {
  list: () => list<RideBooking>(KEYS.bookings),
  get: (idOrRef: string) => byIdOrRef<RideBooking>(KEYS.bookings, idOrRef),
  /** Cached record if this account can see it, otherwise a public lookup by reference. */
  async lookup(ref: string): Promise<RideBooking | undefined> {
    return bookingService.get(ref) ?? trackReference<RideBooking>('booking', ref);
  },

  async create(input: Omit<RideBooking, 'id' | 'reference' | 'status' | 'paymentStatus' | 'createdAt' | 'timeline' | 'customer'>): Promise<RideBooking> {
    const user = currentUser();
    if (!user) throw new Error('Please sign in to confirm your ride.');
    const booking: RideBooking = {
      ...input,
      customer: { name: user.name, phone: user.phone, email: user.email || undefined },
      id: uid(),
      reference: makeReference('RD'),
      userId: user?.id,
      status: 'pending',
      paymentStatus: 'unpaid',
      createdAt: now(),
      timeline: RIDE_STEPS.map((s, i) => ({ key: `r${i}`, label: s.label, done: i === 0, at: i === 0 ? now() : undefined })),
    };
    const { error } = await supabase.from('bookings').insert(toRow(booking, rideColumns(booking)));
    if (error) throw new Error(friendlyError(error, 'We could not save your booking. Please try again.'));
    if (user) upsertLocal(KEYS.bookings, booking);
    storage.set(KEYS.draft(`created:${booking.reference}`), booking);
    return booking;
  },

  update: (id: string, patch: Partial<RideBooking>) => patchRecord<RideBooking>(KEYS.bookings, 'bookings', id, patch, rideColumns),

  canCancel: (b: RideBooking) => ['pending', 'confirmed', 'driver_assigned', 'modification_requested'].includes(b.status),
  canModify: (b: RideBooking) => ['pending', 'confirmed'].includes(b.status),

  async requestCancellation(id: string, reason: string): Promise<ServiceResult<RideBooking>> {
    const b = bookingService.get(id);
    if (!b || !bookingService.canCancel(b)) return { ok: false, error: 'This booking can no longer be cancelled online.' };
    // Before a driver is on the way the customer can cancel outright; after that the team confirms.
    const status: BookingStatus = b.status === 'driver_assigned' ? 'cancellation_requested' : 'cancelled';
    const instructions = `${b.instructions ?? ''}\n[Cancellation: ${reason}]`.trim();
    const { error } = await supabase.from('bookings').update({ status, data: toRow({ ...b, status, instructions }).data }).eq('id', b.id);
    if (error) return { ok: false, error: friendlyError(error) };
    const next = { ...b, status, instructions };
    upsertLocal(KEYS.bookings, next);
    return { ok: true, data: next };
  },

  async requestModification(id: string, changes: { date?: string; time?: string; passengers?: number; note?: string }): Promise<ServiceResult<RideBooking>> {
    const b = bookingService.get(id);
    if (!b || !bookingService.canModify(b)) return { ok: false, error: 'This booking can no longer be modified online.' };
    const { note, ...rest } = changes;
    const next: RideBooking = { ...b, ...rest, status: 'modification_requested', instructions: note ? `${b.instructions ?? ''}\n[Change request: ${note}]`.trim() : b.instructions };
    const { error } = await supabase.from('bookings').update({ status: next.status, data: toRow(next).data }).eq('id', b.id);
    if (error) return { ok: false, error: friendlyError(error) };
    upsertLocal(KEYS.bookings, next);
    return { ok: true, data: next };
  },

  /** Staff: assign (or change) the driver for a trip. */
  assignDriver(id: string, driver: Driver) {
    const b = bookingService.get(id);
    if (!b) return;
    const idx = RIDE_STEPS.findIndex((s) => s.status === b.status);
    if (idx < 1) return bookingService.setStatus(id, 'driver_assigned', driver);
    return bookingService.update(id, { driver });
  },

  /** Staff: move a trip forward. Cancelled trips never progress. */
  setStatus(id: string, status: BookingStatus, driver?: Driver) {
    const b = bookingService.get(id);
    if (!b || b.status === 'cancelled') return;
    const idx = RIDE_STEPS.findIndex((s) => s.status === status);
    const timeline = idx === -1 ? b.timeline : b.timeline.map((t, i) => (i <= idx ? { ...t, done: true, at: t.at ?? now() } : t));
    return bookingService.update(id, { status, timeline, driver: driver ?? b.driver });
  },
};

/* ---------- Deliveries ---------- */
export const deliveryTimeline = () => deliveryStages.map((s, i) => ({ key: s.key, label: s.label, done: i === 0, at: i === 0 ? now() : undefined }));
const deliveryColumns = (d: DeliveryBooking) => ({ payment_status: d.paymentStatus, stage: d.stage, delivery_code: d.deliveryCode });

export const deliveryService = {
  list: () => list<DeliveryBooking>(KEYS.deliveries),
  get: (idOrRef: string) => byIdOrRef<DeliveryBooking>(KEYS.deliveries, idOrRef),
  async lookup(ref: string): Promise<DeliveryBooking | undefined> {
    return deliveryService.get(ref) ?? trackReference<DeliveryBooking>('delivery', ref);
  },

  async create(input: Omit<DeliveryBooking, 'id' | 'reference' | 'status' | 'paymentStatus' | 'createdAt' | 'timeline' | 'stage' | 'deliveryCode'>): Promise<DeliveryBooking> {
    const user = currentUser();
    const d: DeliveryBooking = {
      ...input,
      id: uid(),
      reference: makeReference('DL'),
      userId: user?.id,
      stage: 'received',
      status: 'pending',
      paymentStatus: 'unpaid',
      deliveryCode: deliveryCode(),
      createdAt: now(),
      timeline: deliveryTimeline(),
    };
    const { error } = await supabase.from('deliveries').insert(toRow(d, deliveryColumns(d)));
    if (error) throw new Error(friendlyError(error, 'We could not save your delivery. Please try again.'));
    if (user) upsertLocal(KEYS.deliveries, d);
    // Guests can't read the delivery back, so keep their copy (with the code) on this device.
    storage.set(KEYS.draft(`created:${d.reference}`), d);
    return d;
  },

  update: (id: string, patch: Partial<DeliveryBooking>) => patchRecord<DeliveryBooking>(KEYS.deliveries, 'deliveries', id, patch, deliveryColumns),

  canCancel: (d: DeliveryBooking) => ['received', 'rider_assigned'].includes(d.stage) && !['cancelled', 'cancellation_requested', 'completed'].includes(d.status),

  async requestCancellation(id: string, reason: string): Promise<ServiceResult<DeliveryBooking>> {
    const d = deliveryService.get(id);
    if (!d || !deliveryService.canCancel(d)) return { ok: false, error: 'This delivery can no longer be cancelled online.' };
    const status: BookingStatus = d.stage === 'received' ? 'cancelled' : 'cancellation_requested';
    const next = { ...d, status, instructions: `${d.instructions ?? ''}\n[Cancellation: ${reason}]`.trim() };
    const { error } = await supabase.from('deliveries').update({ status, data: toRow(next).data }).eq('id', d.id);
    if (error) return { ok: false, error: friendlyError(error) };
    upsertLocal(KEYS.deliveries, next);
    return { ok: true, data: next };
  },

  /** Staff: assign (or change) the rider. */
  assignRider(id: string, rider: Driver) {
    const d = deliveryService.get(id);
    if (!d) return;
    if (d.stage === 'received') return deliveryService.setStage(id, 'rider_assigned', rider);
    return deliveryService.update(id, { rider });
  },

  /** Staff: move a delivery to a specific stage. */
  setStage(id: string, stage: DeliveryStage, rider?: Driver) {
    const d = deliveryService.get(id);
    if (!d || d.status === 'cancelled') return d;
    const idx = deliveryStages.findIndex((s) => s.key === stage);
    const timeline = d.timeline.map((t, i) => (i <= idx ? { ...t, done: true, at: t.at ?? now() } : t));
    const status: BookingStatus = stage === 'delivered' ? 'completed' : idx >= 3 ? 'in_progress' : idx >= 1 ? 'driver_assigned' : d.status;
    return deliveryService.update(id, { stage, timeline, status, rider: rider ?? d.rider });
  },

  /** Staff: advance to the next stage. */
  advance(id: string) {
    const d = deliveryService.get(id);
    if (!d || d.status === 'cancelled' || d.status === 'cancellation_requested') return d;
    const idx = deliveryStages.findIndex((s) => s.key === d.stage);
    if (idx >= deliveryStages.length - 1) return d;
    return deliveryService.setStage(id, deliveryStages[idx + 1].key as DeliveryStage);
  },

  /** Recipient confirms with the 4-digit code (works without an account). */
  async confirmDelivery(reference: string, code: string, receivedBy?: string): Promise<ServiceResult<true>> {
    const { data, error } = await supabase.rpc('confirm_delivery', { p_reference: reference, p_code: code, p_received_by: receivedBy ?? null });
    if (error) return { ok: false, error: friendlyError(error) };
    const res = data as { ok: boolean; error?: string } | null;
    if (!res?.ok) return { ok: false, error: res?.error ?? 'Could not confirm this delivery.' };
    return { ok: true, data: true };
  },
};

/* ---------- Quotes ---------- */
export const quoteService = {
  list: () => list<QuoteRequest>(KEYS.quotes),
  async create(input: Omit<QuoteRequest, 'id' | 'reference' | 'status' | 'createdAt'>): Promise<QuoteRequest> {
    const user = currentUser();
    const q: QuoteRequest = { ...input, id: uid(), reference: makeReference('QT'), userId: user?.id, status: 'new', createdAt: now() };
    const { error } = await supabase.from('quotes').insert(toRow(q));
    if (error) throw new Error(friendlyError(error, 'We could not send your request. Please try again.'));
    if (user) upsertLocal(KEYS.quotes, q);
    return q;
  },
  update: (id: string, patch: Partial<QuoteRequest>) => patchRecord<QuoteRequest>(KEYS.quotes, 'quotes', id, patch),
};

/* ---------- Payments ----------
   Online payment is not switched on yet: customers pay the rider on arrival
   (cash or transfer) and staff record the payment here. */
export const paymentService = {
  list: () => list<PaymentRecord>(KEYS.payments),
  /** Staff: record a payment received for a booking, delivery or market order. */
  async record(input: { bookingReference: string; amount: number; method: PaymentMethodKind; description: string; userId?: string }): Promise<ServiceResult<PaymentRecord>> {
    const rec = { id: uid(), reference: makeReference('PY'), user_id: input.userId ?? null, booking_reference: input.bookingReference, amount: input.amount, method: input.method, status: 'paid', description: input.description };
    const { error } = await supabase.from('payments').insert(rec);
    if (error) return { ok: false, error: friendlyError(error) };
    const ride = bookingService.get(input.bookingReference);
    if (ride) bookingService.update(ride.id, { paymentStatus: 'paid' });
    const del = deliveryService.get(input.bookingReference);
    if (del) deliveryService.update(del.id, { paymentStatus: 'paid' });
    const record: PaymentRecord = { id: rec.id, reference: rec.reference, bookingReference: rec.booking_reference, amount: rec.amount, method: rec.method, status: 'paid', createdAt: now(), description: rec.description, userId: input.userId };
    upsertLocal(KEYS.payments, record);
    return { ok: true, data: record };
  },
};

/* ---------- Auth ---------- */
export const STAFF_EMAIL_DOMAIN = 'staff.doorstepgo.app';
export const staffEmail = (username: string) => `${username.trim().toLowerCase()}@${STAFF_EMAIL_DOMAIN}`;

async function loadProfile(userId: string): Promise<User | null> {
  const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
  if (error || !data) return null;
  const user = fromProfile(data);
  storage.setMemory(KEYS.profile, user);
  return user;
}

export const authService = {
  current: currentUser,
  loadProfile,

  async login(email: string, password: string): Promise<ServiceResult<User>> {
    if (email.trim().toLowerCase().endsWith(`@${STAFF_EMAIL_DOMAIN}`)) return { ok: false, error: 'Staff accounts sign in on the admin login page.' };
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error || !data.user) return { ok: false, error: friendlyError(error, 'Those sign-in details are incorrect.') };
    const user = await loadProfile(data.user.id);
    if (!user) return { ok: false, error: 'Your account profile could not be loaded. Please try again.' };
    return { ok: true, data: user };
  },

  /** Staff sign in with a username + password. */
  async loginStaff(username: string, password: string): Promise<ServiceResult<User>> {
    const { data, error } = await supabase.auth.signInWithPassword({ email: staffEmail(username), password });
    if (error || !data.user) return { ok: false, error: 'That username and password do not match a staff account.' };
    const user = await loadProfile(data.user.id);
    if (!user || !isStaffRole(user.role)) {
      await supabase.auth.signOut();
      return { ok: false, error: 'That username and password do not match a staff account.' };
    }
    return { ok: true, data: user };
  },

  /** Returns `needsConfirmation` when the project requires email verification first. */
  async register(input: { name: string; email: string; phone: string; password: string; referral?: string }): Promise<ServiceResult<User | { needsConfirmation: true }>> {
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: { data: { name: input.name.trim(), phone: input.phone.trim(), referred_by: input.referral?.trim().toUpperCase() || null }, emailRedirectTo: `${window.location.origin}/dashboard` },
    });
    if (error) return { ok: false, error: friendlyError(error) };
    if (!data.session || !data.user) return { ok: true, data: { needsConfirmation: true } };
    const user = await loadProfile(data.user.id);
    if (!user) return { ok: false, error: 'Your account was created but could not be loaded. Please sign in.' };
    return { ok: true, data: user };
  },

  async logout() {
    await supabase.auth.signOut();
  },

  /** Change password. Outside a reset-link session the current password is checked first. */
  async changePassword(current: string | null, next: string): Promise<ServiceResult<true>> {
    const user = currentUser();
    if (!user) return { ok: false, error: 'Please sign in again.' };
    if (current !== null) {
      const { data } = await supabase.auth.getUser();
      const mail = data.user?.email;
      if (!mail) return { ok: false, error: 'Please sign in again.' };
      const check = await supabase.auth.signInWithPassword({ email: mail, password: current });
      if (check.error) return { ok: false, error: 'Your current password is incorrect.' };
    }
    const { error } = await supabase.auth.updateUser({ password: next });
    if (error) return { ok: false, error: friendlyError(error) };
    sessionStorage.removeItem('dsg.recovery');
    return { ok: true, data: true };
  },

  async requestPasswordReset(email: string): Promise<ServiceResult<true>> {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/dashboard/profile` });
    if (error) return { ok: false, error: friendlyError(error) };
    return { ok: true, data: true };
  },

  async updateProfile(patch: Partial<Pick<User, 'name' | 'phone' | 'avatar' | 'savedAddresses' | 'favouriteServices' | 'preferences'>>): Promise<ServiceResult<User>> {
    const user = currentUser();
    if (!user) return { ok: false, error: 'Please sign in again.' };
    const next = { ...user, ...patch };
    storage.setMemory(KEYS.profile, next);
    const cols: Record<string, unknown> = {};
    if (patch.name !== undefined) cols.name = patch.name;
    if (patch.phone !== undefined) cols.phone = patch.phone;
    if (patch.avatar !== undefined) cols.avatar = patch.avatar;
    if (patch.savedAddresses !== undefined) cols.saved_addresses = patch.savedAddresses;
    if (patch.favouriteServices !== undefined) cols.favourite_services = patch.favouriteServices;
    if (patch.preferences !== undefined) cols.preferences = patch.preferences;
    const { error } = await supabase.from('profiles').update(cols).eq('id', user.id);
    if (error) {
      storage.setMemory(KEYS.profile, user);
      return { ok: false, error: friendlyError(error) };
    }
    return { ok: true, data: next };
  },

  saveAddress(addr: Omit<SavedAddress, 'id'> & { id?: string }) {
    const u = currentUser();
    if (!u) return;
    const exists = addr.id && u.savedAddresses.some((a) => a.id === addr.id);
    const savedAddresses = exists ? u.savedAddresses.map((a) => (a.id === addr.id ? { ...a, ...addr, id: a.id } : a)) : [...u.savedAddresses, { ...addr, id: uid() }];
    return authService.updateProfile({ savedAddresses });
  },
  removeAddress(id: string) {
    const u = currentUser();
    if (u) return authService.updateProfile({ savedAddresses: u.savedAddresses.filter((a) => a.id !== id) });
  },

  /** Admin: create another staff account (username + password). */
  async createStaff(input: { username: string; password: string; name: string; role: 'admin' | 'dispatcher' }): Promise<ServiceResult<true>> {
    const { error } = await supabase.rpc('create_staff_account', { p_username: input.username, p_password: input.password, p_name: input.name, p_role: input.role });
    if (error) return { ok: false, error: friendlyError(error) };
    return { ok: true, data: true };
  },
};

/* ---------- Drivers / riders (staff) ---------- */
export const driverService = {
  list: () => list<Driver>(KEYS.drivers),
  get: (id: string) => list<Driver>(KEYS.drivers).find((d) => d.id === id),
  async create(input: Pick<Driver, 'name' | 'phone' | 'vehicle' | 'plate'> & Partial<Pick<Driver, 'kind' | 'areaId'>>): Promise<ServiceResult<Driver>> {
    const { data, error } = await supabase
      .from('drivers')
      .insert({ name: input.name, phone: input.phone, vehicle: input.vehicle, plate: input.plate, kind: input.kind ?? 'motorcycle', area_id: input.areaId ?? null, status: 'offline' })
      .select()
      .single();
    if (error) return { ok: false, error: friendlyError(error) };
    const d = fromDriver(data);
    upsertLocal(KEYS.drivers, d);
    return { ok: true, data: d };
  },
  update(id: string, patch: Partial<Pick<Driver, 'name' | 'phone' | 'vehicle' | 'plate' | 'kind' | 'areaId' | 'status' | 'active'>>) {
    const prev = driverService.get(id);
    if (!prev) return;
    upsertLocal(KEYS.drivers, { ...prev, ...patch });
    const cols: Record<string, unknown> = { ...patch };
    if ('areaId' in cols) {
      cols.area_id = cols.areaId ?? null;
      delete cols.areaId;
    }
    void supabase.from('drivers').update(cols).eq('id', id).then(({ error }) => {
      if (error) {
        upsertLocal(KEYS.drivers, prev);
        reportWriteError(error);
      }
    });
  },
};

/* ---------- Merchants, contact, newsletter, complaints ---------- */
export const merchantService = {
  list: () => list<Merchant>(KEYS.merchants),
  async register(input: Omit<Merchant, 'id' | 'status' | 'createdAt'>) {
    const m: Merchant & { userId?: string } = { ...input, id: uid(), reference: makeReference('MC'), userId: currentUser()?.id, status: 'lead', createdAt: now() };
    const { error } = await supabase.from('merchants').insert(toRow(m as Merchant & { reference: string }));
    if (error) throw new Error(friendlyError(error, 'We could not send your registration. Please try again.'));
    return m as Merchant & { reference: string };
  },
  update: (id: string, patch: Partial<Merchant>) => patchRecord<Merchant & { reference: string }>(KEYS.merchants, 'merchants', id, patch),
};

export interface SupportReply { at: string; body: string; author: string }
export interface ContactMessage { id: string; reference: string; name: string; email: string; phone?: string; subject: string; category: string; message: string; createdAt: string; status: 'open' | 'resolved'; userId?: string; replies?: SupportReply[] }
export interface Complaint { id: string; reference: string; bookingReference: string; category: string; details: string; createdAt: string; status: 'open' | 'resolved'; userId?: string; replies?: SupportReply[] }

export const supportService = {
  messages: () => list<ContactMessage>(KEYS.messages),
  complaints: () => list<Complaint>(KEYS.complaints),
  async contact(input: Omit<ContactMessage, 'id' | 'reference' | 'createdAt' | 'status'>) {
    const user = currentUser();
    const m: ContactMessage = { ...input, id: uid(), reference: makeReference('TK'), userId: user?.id, createdAt: now(), status: 'open' };
    const { error } = await supabase.from('contact_messages').insert(toRow(m));
    if (error) throw new Error(friendlyError(error, 'We could not send your message. Please try again.'));
    if (user) upsertLocal(KEYS.messages, m);
    return m;
  },
  resolve: (id: string) => patchRecord<ContactMessage>(KEYS.messages, 'contact_messages', id, { status: 'resolved' }),
  resolveComplaint: (id: string) => patchRecord<Complaint>(KEYS.complaints, 'complaints', id, { status: 'resolved' }),
  /** Staff: save a reply on the ticket and, when the sender has an account, deliver it as an in-app notification. */
  reply(kind: 'message' | 'complaint', id: string, body: string, resolve = false) {
    const key = kind === 'message' ? KEYS.messages : KEYS.complaints;
    const table = kind === 'message' ? 'contact_messages' : 'complaints';
    const prev = list<ContactMessage | Complaint>(key).find((x) => x.id === id);
    if (!prev) return undefined;
    const author = currentUser()?.name ?? 'DoorstepGo support';
    const reply: SupportReply = { at: now(), body, author };
    const next = patchRecord<ContactMessage | Complaint>(key, table, id, { replies: [...(prev.replies ?? []), reply], ...(resolve ? { status: 'resolved' as const } : {}) });
    if (prev.userId) void notificationService.send(prev.userId, { type: 'system', title: `Reply to ${prev.reference}`, body, reference: prev.reference, link: '/dashboard/support' });
    return { record: next, delivered: !!prev.userId };
  },
  async subscribe(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
    const { error } = await supabase.from('newsletter_subscribers').insert({ email: email.trim().toLowerCase() });
    if (error?.code === '23505') return { ok: false, error: 'You are already subscribed.' };
    if (error) return { ok: false, error: friendlyError(error) };
    return { ok: true };
  },
  async complaint(input: { reference: string; category: string; details: string }) {
    const user = currentUser();
    const c: Complaint = { id: uid(), reference: makeReference('TK'), bookingReference: input.reference, category: input.category, details: input.details, userId: user?.id, createdAt: now(), status: 'open' };
    const { error } = await supabase.from('complaints').insert(toRow(c));
    if (error) throw new Error(friendlyError(error, 'We could not submit your complaint. Please try again.'));
    if (user) upsertLocal(KEYS.complaints, c);
    return { ...c, ticket: c.reference };
  },
};

export { fromDataRow };
