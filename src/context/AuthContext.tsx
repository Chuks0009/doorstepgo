import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '@/types';
import { authService } from '@/services/api';
import { startSync, stopSync } from '@/services/live';
import { KEYS, storage } from '@/services/storage';
import { supabase } from '@/services/supabase';

interface AuthCtx {
  user: User | null;
  isAuthed: boolean;
  /** True until the stored session has been checked on page load. */
  loading: boolean;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({ user: null, isAuthed: false, loading: true, logout: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => authService.current());
  const [loading, setLoading] = useState(true);

  // The profile lives in the store so services and realtime updates share it.
  useEffect(() => {
    const off = storage.subscribe(KEYS.profile, () => setUser(authService.current()));
    return () => void off();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const apply = async (userId: string | null) => {
      if (!userId) {
        stopSync();
        storage.setMemory(KEYS.profile, null);
        if (!cancelled) setLoading(false);
        return;
      }
      const profile = authService.current()?.id === userId ? authService.current() : await authService.loadProfile(userId);
      if (cancelled) return;
      if (profile) void startSync(profile);
      setLoading(false);
    };

    void supabase.auth.getSession().then(({ data }) => apply(data.session?.user.id ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') return; // handled by getSession above
      // Arrived from a password-reset email: let Profile set a new password without the old one.
      if (event === 'PASSWORD_RECOVERY') sessionStorage.setItem('dsg.recovery', '1');
      // Defer: Supabase forbids awaiting its own calls inside this callback.
      setTimeout(() => void apply(session?.user.id ?? null), 0);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  return <Ctx.Provider value={{ user, isAuthed: !!user, loading, logout: authService.logout }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
