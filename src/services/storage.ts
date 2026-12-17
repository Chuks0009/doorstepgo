/* =====================================================================
   Client-side store with change events.
   · Persisted keys (cart, drafts, recent locations) live in localStorage.
   · Live keys (bookings, deliveries, notifications…) are held in memory only:
     they are loaded from the backend and kept fresh by realtime updates
     (see services/live.ts), so nothing server-owned is cached on the device.
   ===================================================================== */

const NS = 'dsg:v3:'; // v3 = real backend; older keys held demo data
type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();
const memory = new Map<string, string>(); // fallback when storage is blocked

function rawGet(key: string): string | null {
  try {
    return window.localStorage.getItem(NS + key);
  } catch {
    return memory.get(key) ?? null;
  }
}

function rawSet(key: string, value: string | null) {
  try {
    if (value == null) window.localStorage.removeItem(NS + key);
    else window.localStorage.setItem(NS + key, value);
  } catch {
    if (value == null) memory.delete(key);
    else memory.set(key, value);
  }
}

const cache = new Map<string, unknown>();

export const storage = {
  get<T>(key: string, fallback: T): T {
    if (cache.has(key)) return cache.get(key) as T;
    const raw = rawGet(key);
    if (raw == null) return fallback;
    try {
      const parsed = JSON.parse(raw) as T;
      cache.set(key, parsed);
      return parsed;
    } catch {
      return fallback;
    }
  },
  set<T>(key: string, value: T) {
    cache.set(key, value);
    rawSet(key, JSON.stringify(value));
    emit(key);
  },
  update<T>(key: string, fallback: T, fn: (prev: T) => T) {
    const next = fn(storage.get(key, fallback));
    storage.set(key, next);
    return next;
  },
  remove(key: string) {
    cache.delete(key);
    rawSet(key, null);
    emit(key);
  },
  /** Hold a value in memory only (never written to localStorage). */
  setMemory<T>(key: string, value: T) {
    cache.set(key, value);
    emit(key);
  },
  subscribe(key: string, fn: Listener) {
    if (!listeners.has(key)) listeners.set(key, new Set());
    listeners.get(key)!.add(fn);
    return () => listeners.get(key)?.delete(fn);
  },
  resetAll() {
    try {
      Object.keys(window.localStorage)
        .filter((k) => k.startsWith(NS))
        .forEach((k) => window.localStorage.removeItem(k));
    } catch {
      /* ignore */
    }
    memory.clear();
    const keys = [...cache.keys()];
    cache.clear();
    keys.forEach(emit);
  },
};

function emit(key: string) {
  listeners.get(key)?.forEach((fn) => fn());
}

// keep tabs in sync
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (!e.key?.startsWith(NS)) return;
    const key = e.key.slice(NS.length);
    cache.delete(key);
    emit(key);
  });
}

export const KEYS = {
  profile: 'profile',
  bookings: 'bookings',
  deliveries: 'deliveries',
  quotes: 'quotes',
  payments: 'payments',
  notifications: 'notifications',
  merchants: 'merchants',
  messages: 'contact-messages',
  complaints: 'complaints',
  drivers: 'drivers',
  recentLocations: 'recent-locations',
  marketOrders: 'market-orders',
  marketCart: 'market-cart',
  draft: (name: string) => `draft:${name}`,
} as const;

// Remove data left behind by the old in-browser demo build.
if (typeof window !== 'undefined') {
  try {
    Object.keys(window.localStorage)
      .filter((k) => k.startsWith('dsg:v1:') || k.startsWith('dsg:v2:'))
      .forEach((k) => window.localStorage.removeItem(k));
  } catch {
    /* ignore */
  }
}
