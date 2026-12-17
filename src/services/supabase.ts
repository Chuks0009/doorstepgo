/* Lovable Cloud (Supabase) client. Values come from the project's .env:
   VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (the public anon key). */
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined;

export const backendConfigured = Boolean(url && key);

if (!backendConfigured) {
  console.error('[DoorstepGo] Backend is not configured: set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env');
}

export const supabase = createClient(url ?? 'http://localhost:54321', key ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  realtime: { params: { eventsPerSecond: 10 } },
});

/** Turn a Supabase/Postgres error into a sentence a customer can read. */
export function friendlyError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const msg = (err as { message?: string } | null)?.message?.trim();
  if (!msg) return fallback;
  if (/failed to fetch|network/i.test(msg)) return 'We could not reach DoorstepGo. Check your connection and try again.';
  if (/invalid login credentials/i.test(msg)) return 'Those sign-in details are incorrect.';
  if (/email not confirmed/i.test(msg)) return 'Please confirm your email address first — check your inbox for our link.';
  if (/already registered|already exists/i.test(msg)) return 'An account with this email already exists. Try signing in.';
  if (/row-level security|permission denied|not allowed/i.test(msg)) return 'You do not have permission to do that.';
  return msg.replace(/^.*?exception:\s*/i, '');
}
