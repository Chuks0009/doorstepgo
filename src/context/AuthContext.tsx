import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User } from '@/types';
import { authService } from '@/services/api';
import { clearCurrentUser, getCurrentUser, isSessionReady, loadCurrentUser, subscribeSession } from '@/services/session';
import { supabase } from '@/integrations/supabase/client';

interface AuthCtx {
  user: User | null;
  isAuthed: boolean;
  /** False until the saved sign-in has been checked with Lovable Cloud. */
  ready: boolean;
  /** Inverse of `ready`, for pages written against the older context. */
  loading: boolean;
  logout: () => void;
}

const Ctx = createContext<AuthCtx>({ user: null, isAuthed: false, ready: false, loading: true, logout: () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const unsub = subscribeSession(() => {
      setUser(getCurrentUser());
      setReady(isSessionReady());
    });
    void loadCurrentUser();
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') clearCurrentUser();
      else if (event === 'SIGNED_IN' || event === 'USER_UPDATED') setTimeout(() => void loadCurrentUser(), 0);
    });
    return () => {
      unsub();
      data.subscription.unsubscribe();
    };
  }, []);
  return <Ctx.Provider value={{ user, isAuthed: !!user, ready, loading: !ready, logout: () => void authService.logout() }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
