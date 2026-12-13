import type { Session } from '@supabase/supabase-js';
import { createContext, useContext } from 'react';
import type { Profile } from '../types';

export interface AuthState {
  loading: boolean;
  session: Session | null;
  profile: Profile | null;
}

export interface AuthContextValue extends AuthState {
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth harus dipakai di dalam AuthProvider.');
  return value;
}

/** Untuk halaman di dalam ProtectedRoute: profil dijamin ada. */
export function useStaff(): { profile: Profile; signOut: () => Promise<void> } {
  const { profile, signOut } = useAuth();
  if (!profile) throw new Error('useStaff hanya boleh dipakai di dalam ProtectedRoute.');
  return { profile, signOut };
}
