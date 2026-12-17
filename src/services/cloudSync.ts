/* Keeps bookings, deliveries, payments and notifications in Lovable Cloud.
   Pages keep reading them synchronously through `storage`; this module loads
   the signed-in user's rows (all rows for admins) and writes changes back. */
import { supabase } from '@/integrations/supabase/client';
import { KEYS, hydrateKey, registerCloudKeys } from './storage';

const TABLES = {
  [KEYS.bookings]: 'bookings',
  [KEYS.deliveries]: 'deliveries',
  [KEYS.payments]: 'payments',
  [KEYS.notifications]: 'notifications',
  [KEYS.quotes]: 'quotes',
  [KEYS.merchants]: 'merchants',
  [KEYS.messages]: 'contact_messages',
  [KEYS.complaints]: 'complaints',
  [KEYS.marketOrders]: 'market_orders',
} as const;
/** Tables visitors may submit to without signing in; only admins edit them and nobody deletes. */
const PUBLIC_SUBMIT = new Set<string>(['quotes', 'merchants', 'contact_messages']);
const NO_DELETE = new Set<string>(['quotes', 'merchants', 'contact_messages', 'complaints', 'market_orders']);
type Table = (typeof TABLES)[keyof typeof TABLES];
type Item = { id: string; reference?: string; createdAt?: string };

let userId: string | null = null;
/** Who owns each loaded row, so admin edits keep the original owner. */
const owners = new Map<string, string>();

function write(key: string, prev: unknown, next: unknown) {
  const table = TABLES[key as keyof typeof TABLES] as Table | undefined;
  if (!table || (!userId && !PUBLIC_SUBMIT.has(table))) return;
  const before = new Map(((prev as Item[] | undefined) ?? []).map((i) => [i.id, i]));
  const after = (next as Item[]) ?? [];
  const afterIds = new Set(after.map((i) => i.id));
  for (const item of after) {
    const old = before.get(item.id);
    if (old === item) continue;
    if (!userId && old) continue;
    const owner = owners.get(item.id) ?? userId;
    if (owner) owners.set(item.id, owner);
    const row = { id: item.id, user_id: owner as string, reference: item.reference ?? null, data: item as never, updated_at: new Date().toISOString() };
    const q = old
      ? supabase.from(table as 'bookings').update(row).eq('id', item.id)
      : supabase.from(table as 'bookings').insert({ ...row, ...(item.createdAt ? { created_at: item.createdAt } : {}) });
    void q.then(({ error }) => error && console.error(`Saving to ${table} failed`, error.message));
  }
  const removed = [...before.keys()].filter((id) => !afterIds.has(id));
  if (removed.length && !NO_DELETE.has(table)) void supabase.from(table as 'bookings').delete().in('id', removed).then(({ error }) => error && console.error(`Deleting from ${table} failed`, error.message));
}

registerCloudKeys(Object.keys(TABLES), write);

export async function loadCloudData(uid: string | null) {
  userId = uid;
  owners.clear();
  if (!uid) {
    Object.keys(TABLES).forEach((k) => hydrateKey(k, []));
    return;
  }
  await Promise.all(
    Object.entries(TABLES).map(async ([key, table]) => {
      const { data, error } = await supabase.from(table as 'bookings').select('id, user_id, data').order('created_at', { ascending: false });
      if (error) {
        console.error(`Loading ${table} failed`, error.message);
        return;
      }
      (data ?? []).forEach((r) => r.user_id && owners.set(r.id, r.user_id));
      hydrateKey(key, (data ?? []).map((r) => r.data));
    }),
  );
}
