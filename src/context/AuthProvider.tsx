import type { Session } from '@supabase/supabase-js';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { getProfile } from '../lib/api';
import { supabase } from '../lib/supabase';
import type { Profile } from '../types';
import { AuthContext, type AuthContextValue, type AuthState } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ loading: true, session: null, profile: null });

  useEffect(() => {
    let active = true;

    const load = async (session: Session | null) => {
      let profile: Profile | null = null;
      if (session) {
        try {
          const row = await getProfile(session.user.id);
          profile = row?.is_active ? row : null;
        } catch {
          profile = null;
        }
      }
      if (active) setState({ loading: false, session, profile });
    };

    // Jangan memanggil supabase langsung di dalam callback ini (risiko deadlock).
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setTimeout(() => {
        void load(session);
      }, 0);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      signIn: async (email, password) => {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        return { error };
      },
      signOut: async () => {
        await supabase.auth.signOut();
      },
    }),
    [state],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
