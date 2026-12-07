import { supabase } from '@/integrations/supabase/client';
import type { User } from '@/types';
import { loadCloudData } from './cloudSync';

/** In-memory copy of the signed-in user's profile, loaded from Lovable Cloud. */
let current: User | null = null;
let ready = false;
const listeners = new Set<() => void>();

export const getCurrentUser = () => current;
export const isSessionReady = () => ready;
export function subscribeSession(fn: () => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
function emit() {
  listeners.forEach((l) => l());
}

type ProfileRow = {
  id: string; name: string; email: string; phone: string; avatar: string | null;
  member_since: string; loyalty_points: number; referral_code: string;
  saved_addresses: unknown; favourite_services: unknown; preferences: unknown;
};

function toUser(p: ProfileRow, isAdmin: boolean): User {
  return {
    id: p.id,
    name: p.name,
    email: p.email,
    phone: p.phone,
    role: (isAdmin ? 'admin' : 'customer') as User['role'],
    ...(p.avatar ? { avatar: p.avatar } : {}),
    memberSince: p.member_since,
    loyaltyPoints: p.loyalty_points,
    referralCode: p.referral_code,
    savedAddresses: (p.saved_addresses as User['savedAddresses']) ?? [],
    favouriteServices: (p.favourite_services as User['favouriteServices']) ?? [],
    preferences: (p.preferences as User['preferences']) ?? { sms: true, email: true, push: true, whatsapp: true, marketing: false },
  };
}

export async function loadCurrentUser(): Promise<User | null> {
  const { data: auth } = await supabase.auth.getUser();
  const uid = auth.user?.id;
  if (!uid) {
    current = null;
  } else {
    const [{ data: profile }, { data: roles }] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('user_roles').select('role').eq('user_id', uid),
    ]);
    const isAdmin = (roles ?? []).some((r) => r.role === 'admin');
    current = profile ? toUser(profile as ProfileRow, isAdmin) : null;
  }
  await loadCloudData(current?.id ?? null);
  ready = true;
  emit();
  return current;
}

export function clearCurrentUser() {
  current = null;
  void loadCloudData(null);
  ready = true;
  emit();
}

export async function saveProfile(patch: Partial<User>) {
  if (!current) return;
  current = { ...current, ...patch };
  emit();
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) row['name'] = patch.name;
  if (patch.phone !== undefined) row['phone'] = patch.phone;
  if (patch.avatar !== undefined) row['avatar'] = patch.avatar;
  if (patch.savedAddresses !== undefined) row['saved_addresses'] = patch.savedAddresses;
  if (patch.favouriteServices !== undefined) row['favourite_services'] = patch.favouriteServices;
  if (patch.preferences !== undefined) row['preferences'] = patch.preferences;
  const { error } = await supabase.from('profiles').update(row as never).eq('id', current.id);
  if (error) console.error('Profile save failed', error.message);
}
