'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createBrowserSupabase, isAuthConfigured } from '../../lib/supabase/browser.ts';
import type { UserProfile, UserStats } from '../../auth/validation.ts';
import type { WeeklyStat } from '../profile/weekly-stats.ts';

export type AuthUser = { id: string; email?: string };

type AuthContextValue = {
  enabled: boolean;
  loading: boolean;
  user: AuthUser | null;
  profile: UserProfile | null;
  stats: UserStats | null;
  weeklyStats: WeeklyStat[] | null;
  refresh: () => Promise<void>;
  signIn: (
    email: string,
    password: string,
  ) => Promise<{ ok: true } | { ok: false; error: string; unconfirmed?: boolean }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue>({
  enabled: false,
  loading: false,
  user: null,
  profile: null,
  stats: null,
  weeklyStats: null,
  refresh: async () => {},
  signIn: async () => ({ ok: false, error: 'Autenticação indisponível.' }),
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const enabled = isAuthConfigured();
  const [loading, setLoading] = useState(enabled);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [weeklyStats, setWeeklyStats] = useState<WeeklyStat[] | null>(null);
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    const id = ++requestId.current;
    try {
      const res = await fetch('/api/profile', { cache: 'no-store' });
      if (!res.ok) throw Error('Perfil indisponível');
      const data = (await res.json()) as {
        user: AuthUser | null;
        profile: UserProfile | null;
        stats: UserStats | null;
        weeklyStats: WeeklyStat[] | null;
      };
      if (id !== requestId.current) return;
      setUser(data.user);
      setProfile(data.profile);
      setStats(data.stats);
      setWeeklyStats(data.weeklyStats ?? null);
    } catch {
      if (id === requestId.current) setWeeklyStats(null);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    void refresh();
    const supabase = createBrowserSupabase();
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange(() => {
      void refresh();
    });
    return () => data.subscription.unsubscribe();
  }, [enabled, refresh]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      const supabase = createBrowserSupabase();
      if (!supabase) return { ok: false as const, error: 'Autenticação indisponível.' };
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) {
        const msg = error.message.toLowerCase();
        if (msg.includes('email not confirmed')) {
          return {
            ok: false as const,
            error: 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.',
            unconfirmed: true,
          };
        }
        return { ok: false as const, error: 'E-mail ou senha incorretos.' };
      }
      await refresh();
      return { ok: true as const };
    },
    [refresh],
  );

  const signOut = useCallback(async () => {
    const supabase = createBrowserSupabase();
    if (supabase) await supabase.auth.signOut();
    requestId.current++;
    setLoading(false);
    setUser(null);
    setProfile(null);
    setStats(null);
    setWeeklyStats(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{ enabled, loading, user, profile, stats, weeklyStats, refresh, signIn, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
