/* =====================================================================
   API LAYER — Lovable Cloud
   ---------------------------------------------------------------------
   Records are read synchronously from the `storage` cache, which
   cloudSync.ts fills on sign-in (own rows; all rows for admins) and
   writes back on change. New records are inserted directly first, so a
   failed save is reported to the person instead of being lost.
   ===================================================================== */
import type {
  AppNotification, BookingStatus, DeliveryBooking, DeliveryStage, Driver, Merchant, PaymentMethodKind,
  PaymentRecord, QuoteRequest, RideBooking, SavedAddress, ServiceResult, User,
} from '@/types';
import { KEYS, hydrateKey, storage } from './storage';
import { supabase } from '@/integrations/supabase/client';
import { clearCurrentUser, getCurrentUser, loadCurrentUser, saveProfile } from './session';
import { deliveryStages } from '@/config/stages';
import { deliveryCode, makeReference, uid } from '@/utils';

const now = () => new Date().toISOString();
const list = <T,>(key: string) => storage.get<T[]>(key, []);
const byIdOrRef = <T extends { id: string; reference: string }>(key: string, idOrRef: string) => {
  const q = idOrRef.trim().toLowerCase();
  return list<T>(key).find((x) => x.id === idOrRef || x.reference.toLowerCase() === q);
};
const currentUser = () => getCurrentUser();

/** Kept for callers from the demo build; data now comes from Lovable Cloud. */
export function ensureSeed() {}

/* ---------- Errors ---------- */
export const WRITE_ERROR_EVENT = 'dsg:write-error';
function friendlyError(err: unknown, fallback = 'Something went wrong. Please try again.') {
  const msg = (err as { message?: string } | null)?.message ?? '';
  if (/fetch|network/i.test(msg)) return 'You appear to be offline. Check your connection and try again.';
  if (/row-level security|permission/i.test(msg)) return 'You do not have permission to do that.';
  return msg || fallback;
}

/** Insert a new record, then add it to the local cache without a second write. */
async function insertRecord<T extends { id: string; reference?: string; createdAt?: string }>(key: string, table: string, item: T, owner: string | null, fallback: string) {
  const row = { id: item.id, user_id: owner, reference: item.reference ?? null, data: item, ...(item.createdAt ? { created_at: item.createdAt } : {}) };
  const { error } = await supabase.from(table as never).insert(row as never);
  if (error) throw new Error(friendlyError(error, fallback));
  if (owner) hydrateKey(key, [item, ...list<T>(key)]);
}

/** Apply a patch to a cached record; cloudSync saves the change. */
function patchRecord<T extends { id: string }>(key: string, id: string, patch: Partial<T>): T | undefined {
  let out: T | undefined;
  storage.update<T[]>(key, [], (p) => p.map((x) => (x.id === id ? (out = { ...x, ...patch }) : x)));
  return out;
}

/* ---------- Notifications ---------- */
export const notificationService = {
  list: () => list<AppNotification>(KEYS.notifications),
  markRead: (id: string) => void patchRecord<AppNotification>(KEYS.notifications, id, { read: true }),
  markAllRead: () => storage.update<AppNotification[]>(KEYS.notifications, [], (p) => p.map((x) => ({ ...x, read: true }))),
  remove: (id: string) => storage.update<AppNotification[]>(KEYS.notifications, [], (p) => p.filter((x) => x.id !== id)),
  clear: () => storage.set(KEYS.notifications, []),
  /** In-app message. Only the signed-in user's own inbox can be written to from the browser. */
  async send(userId: string, n: Pick<AppNotification, 'type' | 'title' | 'body'> & { link?: string; reference?: string }) {
    if (userId !== currentUser()?.id) return;
    const item: AppNotification = { ...n, id: uid(), createdAt: now(), read: false, channels: ['in_app'] };
    storage.update<AppNotification[]>(KEYS.notifications, [], (p) => [item, ...p]);
  },
};

/* ---------- Rides ---------- */
const RIDE_STEPS: { status: BookingStatus; label: string }[] = [
  { status: 'pending', label: 'Booking received' },
  { status: 'driver_assigned', label: 'Driver assigned' },
  { status: 'driver_arriving', label: 'Driver arriving' },
  { status: 'in_progress', label: 'Trip started' },
  { status: 'completed', label: 'Trip completed' },
];

export const bookingService = {
  list: () => list<RideBooking>(KEYS.bookings),
  get: (idOrRef: string) => byIdOrRef<RideBooking>(KEYS.bookings, idOrRef),
  /** Bookings are visible to their owner and to admins once signed in. */
  async lookup(ref: string): Promise<RideBooking | undefined> {
    return bookingService.get(ref) ?? storage.get<RideBooking | undefined>(KEYS.draft(`created:${ref.trim().toUpperCase()}`), undefined);
  },

  async create(input: Omit<RideBooking, 'id' | 'reference' | 'status' | 'paymentStatus' | 'createdAt' | 'timeline' | 'customer'>): Promise<RideBooking> {
    const user = currentUser();
    if (!user) throw new Error('Please sign in to confirm your ride.');
    const booking: RideBooking = {
      ...input,
      customer: { name: user.name, phone: user.phone, email: user.email || undefined },
      id: uid(),
      reference: makeReference('RD'),
      userId: user.id,
      status: 'pending',
      paymentStatus: 'unpaid',
      createdAt: now(),
      timeline: RIDE_STEPS.map((s, i) => ({ key: `r${i}`, label: s.label, done: i === 0, at: i === 0 ? now() : undefined })),
    };
    await insertRecord(KEYS.bookings, 'bookings', booking, user.id, 'We could not save your booking. Please try again.');
    return booking;
  },

  update: (id: string, patch: Partial<RideBooking>) => patchRecord<RideBooking>(KEYS.bookings, id, patch),

  canCancel: (b: RideBooking) => ['pending', 'confirmed', 'driver_assigned', 'modification_requested'].includes(b.status),
  canModify: (b: RideBooking) => ['pending', 'confirmed'].includes(b.status),

  async requestCancellation(id: string, reason: string): Promise<ServiceResult<RideBooking>> {
    const b = bookingService.get(id);
    if (!b || !bookingService.canCancel(b)) return { ok: false, error: 'This booking can no longer be cancelled online.' };
    // Before a driver is on the way the customer can cancel outright; after that the team confirms.
    const status: BookingStatus = b.status === 'driver_assigned' ? 'cancellation_requested' : 'cancelled';
    const next = bookingService.update(id, { status, instructions: `${b.instructions ?? ''}\n[Cancellation: ${reason}]`.trim() })!;
    return { ok: true, data: next };
  },

  async requestModification(id: string, changes: { date?: string; time?: string; passengers?: number; note?: string }): Promise<ServiceResult<RideBooking>> {
    const b = bookingService.get(id);
    if (!b || !bookingService.canModify(b)) return { ok: false, error: 'This booking can no longer be modified online.' };
    const { note, ...rest } = changes;
    const next = bookingService.update(id, { ...rest, status: 'modification_requested', instructions: note ? `${b.instructions ?? ''}\n[Change request: ${note}]`.trim() : b.instructions })!;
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

export const deliveryService = {
  list: () => list<DeliveryBooking>(KEYS.deliveries),
  get: (idOrRef: string) => byIdOrRef<DeliveryBooking>(KEYS.deliveries, idOrRef),
  async lookup(ref: string): Promise<DeliveryBooking | undefined> {
    return deliveryService.get(ref) ?? storage.get<DeliveryBooking | undefined>(KEYS.draft(`created:${ref.trim().toUpperCase()}`), undefined);
  },

  async create(input: Omit<DeliveryBooking, 'id' | 'reference' | 'status' | 'paymentStatus' | 'createdAt' | 'timeline' | 'stage' | 'deliveryCode'>): Promise<DeliveryBooking> {
    const user = currentUser();
    if (!user) throw new Error('Please sign in to book your delivery.');
    const d: DeliveryBooking = {
      ...input,
      id: uid(),
      reference: makeReference('DL'),
      userId: user.id,
      stage: 'received',
      status: 'pending',
      paymentStatus: 'unpaid',
      deliveryCode: deliveryCode(),
      createdAt: now(),
      timeline: deliveryTimeline(),
    };
    await insertRecord(KEYS.deliveries, 'deliveries', d, user.id, 'We could not save your delivery. Please try again.');
    return d;
  },

  update: (id: string, patch: Partial<DeliveryBooking>) => patchRecord<DeliveryBooking>(KEYS.deliveries, id, patch),

  canCancel: (d: DeliveryBooking) => ['received', 'rider_assigned'].includes(d.stage) && !['cancelled', 'cancellation_requested', 'completed'].includes(d.status),

  async requestCancellation(id: string, reason: string): Promise<ServiceResult<DeliveryBooking>> {
    const d = deliveryService.get(id);
    if (!d || !deliveryService.canCancel(d)) return { ok: false, error: 'This delivery can no longer be cancelled online.' };
    const status: BookingStatus = d.stage === 'received' ? 'cancelled' : 'cancellation_requested';
    const next = deliveryService.update(id, { status, instructions: `${d.instructions ?? ''}\n[Cancellation: ${reason}]`.trim() })!;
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

  /** Confirm with the 4-digit code. Needs the owner's or an admin's session. */
  async confirmDelivery(reference: string, code: string, receivedBy?: string): Promise<ServiceResult<true>> {
    const d = deliveryService.get(reference);
    if (!d) return { ok: false, error: 'Sign in with the account that booked this delivery to confirm it.' };
    if (code.trim() !== d.deliveryCode) return { ok: false, error: 'That delivery code does not match. Ask the sender to check it.' };
    const timeline = d.timeline.map((t) => ({ ...t, done: true, at: t.at ?? now() }));
    deliveryService.update(d.id, { stage: 'delivered', status: 'completed', timeline, proof: { method: 'code', at: now(), receivedBy } });
    return { ok: true, data: true };
  },
};

/* ---------- Quotes ---------- */
export const quoteService = {
  list: () => list<QuoteRequest>(KEYS.quotes),
  async create(input: Omit<QuoteRequest, 'id' | 'reference' | 'status' | 'createdAt'>): Promise<QuoteRequest> {
    const user = currentUser();
    const q: QuoteRequest = { ...input, id: uid(), reference: makeReference('QT'), userId: user?.id, status: 'new', createdAt: now() };
    await insertRecord(KEYS.quotes, 'quotes', q, user?.id ?? null, 'We could not send your request. Please try again.');
    return q;
  },
  update: (id: string, patch: Partial<QuoteRequest>) => patchRecord<QuoteRequest>(KEYS.quotes, id, patch),
};

/* ---------- Payments ----------
   Online payment is not switched on yet: customers pay the rider on arrival
   (cash or transfer) and staff record the payment here. */
export const paymentService = {
  list: () => list<PaymentRecord>(KEYS.payments),
  /** Staff: record a payment received for a booking, delivery or market order. */
  async record(input: { bookingReference: string; amount: number; method: PaymentMethodKind; description: string; userId?: string }): Promise<ServiceResult<PaymentRecord>> {
    const staff = currentUser();
    if (!staff) return { ok: false, error: 'Please sign in again.' };
    const record: PaymentRecord = { id: uid(), reference: makeReference('PY'), bookingReference: input.bookingReference, amount: input.amount, method: input.method, status: 'paid', createdAt: now(), description: input.description, userId: input.userId };
    try {
      await insertRecord(KEYS.payments, 'payments', record, staff.id, 'Could not record this payment.');
    } catch (e) {
      return { ok: false, error: (e as Error).message };
    }
    const ride = bookingService.get(input.bookingReference);
    if (ride) bookingService.update(ride.id, { paymentStatus: 'paid' });
    const del = deliveryService.get(input.bookingReference);
    if (del) deliveryService.update(del.id, { paymentStatus: 'paid' });
    return { ok: true, data: record };
  },
};

/* ---------- Auth ---------- */
export const STAFF_EMAIL_DOMAIN = 'staff.doorstepgo.app';
export const staffEmail = (username: string) => `${username.trim().toLowerCase()}@${STAFF_EMAIL_DOMAIN}`;

export const authService = {
  current: currentUser,

  async login(email: string, password: string): Promise<ServiceResult<User>> {
    if (email.trim().toLowerCase().endsWith(`@${STAFF_EMAIL_DOMAIN}`)) return { ok: false, error: 'Staff accounts sign in on the admin login page.' };
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { ok: false, error: /confirm/i.test(error.message) ? 'Please confirm your email first — check your inbox for the link.' : 'Email or password is incorrect.' };
    const u = await loadCurrentUser();
    if (!u) return { ok: false, error: 'We could not load your account. Please try again.' };
    return { ok: true, data: u };
  },

  /** Staff sign in with a username + password; only admin accounts are let through. */
  async loginStaff(username: string, password: string): Promise<ServiceResult<User>> {
    const email = username.includes('@') ? username.trim() : staffEmail(username);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, error: 'That username and password do not match a staff account.' };
    const u = await loadCurrentUser();
    if (!u || u.role !== 'admin') {
      await authService.logout();
      return { ok: false, error: 'That username and password do not match a staff account.' };
    }
    return { ok: true, data: u };
  },

  /** Returns `needsConfirmation` when the user must click the email link first. */
  async register(input: { name: string; email: string; phone: string; password: string; referral?: string }): Promise<ServiceResult<User | { needsConfirmation: true }>> {
    const { data, error } = await supabase.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: { emailRedirectTo: window.location.origin, data: { name: input.name.trim(), phone: input.phone.trim(), referred_by: input.referral?.trim().toUpperCase() || null } },
    });
    if (error) return { ok: false, error: /registered|exists/i.test(error.message) ? 'An account with this email already exists.' : error.message };
    if (!data.session) return { ok: true, data: { needsConfirmation: true } };
    const u = await loadCurrentUser();
    if (!u) return { ok: false, error: 'Your account was created but could not be loaded. Please sign in.' };
    return { ok: true, data: u };
  },

  async resetPassword(email: string) {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
    return error ? error.message : null;
  },

  async requestPasswordReset(email: string): Promise<ServiceResult<true>> {
    const err = await authService.resetPassword(email);
    return err ? { ok: false, error: err } : { ok: true, data: true };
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

  async logout() {
    await supabase.auth.signOut();
    clearCurrentUser();
  },

  async updateProfile(patch: Partial<Pick<User, 'name' | 'phone' | 'avatar' | 'savedAddresses' | 'favouriteServices' | 'preferences'>>): Promise<ServiceResult<User>> {
    const user = currentUser();
    if (!user) return { ok: false, error: 'Please sign in again.' };
    await saveProfile(patch);
    return { ok: true, data: currentUser() ?? { ...user, ...patch } };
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
    if (!u) return;
    return authService.updateProfile({ savedAddresses: u.savedAddresses.filter((a) => a.id !== id) });
  },
};

/* ---------- Drivers / riders (staff) ----------
   Kept on the admin's device until a Lovable Cloud `drivers` table exists. */
export const driverService = {
  list: () => list<Driver>(KEYS.drivers),
  get: (id: string) => list<Driver>(KEYS.drivers).find((d) => d.id === id),
  async create(input: Pick<Driver, 'name' | 'phone' | 'vehicle' | 'plate'> & Partial<Pick<Driver, 'kind' | 'areaId'>>): Promise<ServiceResult<Driver>> {
    const d: Driver = { id: uid(), name: input.name, phone: input.phone, vehicle: input.vehicle, plate: input.plate, kind: input.kind ?? 'motorcycle', areaId: input.areaId, status: 'offline', rating: 5, trips: 0, active: true, createdAt: now() };
    storage.update<Driver[]>(KEYS.drivers, [], (p) => [d, ...p]);
    return { ok: true, data: d };
  },
  update(id: string, patch: Partial<Pick<Driver, 'name' | 'phone' | 'vehicle' | 'plate' | 'kind' | 'areaId' | 'status' | 'active'>>) {
    patchRecord<Driver>(KEYS.drivers, id, patch);
  },
};

/* ---------- Merchants, contact, newsletter, complaints ---------- */
export const merchantService = {
  list: () => list<Merchant>(KEYS.merchants),
  async register(input: Omit<Merchant, 'id' | 'status' | 'createdAt'>) {
    const user = currentUser();
    const m = { ...input, id: uid(), reference: makeReference('MC'), userId: user?.id, status: 'lead', createdAt: now() } as Merchant & { reference: string };
    await insertRecord(KEYS.merchants, 'merchants', m, user?.id ?? null, 'We could not send your registration. Please try again.');
    return m;
  },
  update: (id: string, patch: Partial<Merchant>) => patchRecord<Merchant>(KEYS.merchants, id, patch),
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
    await insertRecord(KEYS.messages, 'contact_messages', m, user?.id ?? null, 'We could not send your message. Please try again.');
    return m;
  },
  resolve: (id: string) => patchRecord<ContactMessage>(KEYS.messages, id, { status: 'resolved' }),
  resolveComplaint: (id: string) => patchRecord<Complaint>(KEYS.complaints, id, { status: 'resolved' }),
  /** Staff: save a reply on the ticket. The sender sees it on their support page. */
  reply(kind: 'message' | 'complaint', id: string, body: string, resolve = false) {
    const key = kind === 'message' ? KEYS.messages : KEYS.complaints;
    const prev = list<ContactMessage | Complaint>(key).find((x) => x.id === id);
    if (!prev) return undefined;
    const reply: SupportReply = { at: now(), body, author: currentUser()?.name ?? 'DoorstepGo support' };
    const next = patchRecord<ContactMessage | Complaint>(key, id, { replies: [...(prev.replies ?? []), reply], ...(resolve ? { status: 'resolved' as const } : {}) });
    return { record: next, delivered: !!prev.userId };
  },
  async subscribe(email: string): Promise<{ ok: true } | { ok: false; error: string }> {
    const { error } = await supabase.from('newsletter_subscribers').insert({ email: email.trim().toLowerCase() });
    if (error?.code === '23505') return { ok: false, error: 'You are already subscribed.' };
    if (error) return { ok: false, error: 'Could not subscribe right now. Please try again.' };
    return { ok: true };
  },
  async complaint(input: { reference: string; category: string; details: string }) {
    const user = currentUser();
    if (!user) throw new Error('Please sign in to submit a complaint.');
    const c: Complaint = { id: uid(), reference: makeReference('TK'), bookingReference: input.reference, category: input.category, details: input.details, userId: user.id, createdAt: now(), status: 'open' };
    await insertRecord(KEYS.complaints, 'complaints', c, user.id, 'We could not submit your complaint. Please try again.');
    return { ...c, ticket: c.reference };
  },
};
