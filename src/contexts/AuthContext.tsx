import React, { createContext, useContext, useEffect, useState } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase, SUPABASE_IS_CONFIGURED } from '../services/supabase/client';
import { safeAsyncStorage } from '../services/safeAsyncStorage';
import { isMasterEmail } from '../config/masterAccount';
import { clearMasterLogin, saveMasterLogin } from '../services/masterAccountStorage';
import { deleteAccountForCurrentSession } from '../services/deleteAccountService';

const GUEST_KEY = 'soulpace_is_guest';
const DEV_ACCOUNT_KEY = 'soulpace_dev_account';
const DEV_AUTH_USER_KEY = 'soulpace_dev_auth_user';
const DEV_AUTH_MODE = __DEV__ && !SUPABASE_IS_CONFIGURED;

type DevAccount = {
  id: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
};

export type SignUpResult = {
  error: Error | null;
  /** True when Supabase requires email verification before a session exists. */
  needsEmailConfirmation?: boolean;
};

type AuthContextType = {
  session: Session | null;
  user: User | null;
  loading: boolean;
  isGuest: boolean;
  signUp: (email: string, password: string, firstName: string, lastName: string) => Promise<SignUpResult>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  /** Permanently deletes the account (Supabase) or clears local dev session. */
  deleteAccount: () => Promise<{ error: Error | null }>;
  signInAsGuest: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function ensureProfileExists(userId: string) {
  const { data: existing } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', userId)
    .single();
  if (!existing) {
    await supabase.from('profiles').insert({ id: userId, onboarding_data: {}, onboarding_complete: false });
  }
}

function toDevUser(account: Pick<DevAccount, 'id' | 'email' | 'firstName' | 'lastName'>): User {
  return {
    id: account.id,
    email: account.email,
    app_metadata: { provider: 'email' },
    user_metadata: { first_name: account.firstName, last_name: account.lastName },
    aud: 'authenticated',
    created_at: new Date().toISOString(),
  } as User;
}

function toDevSession(user: User): Session {
  return {
    access_token: 'dev-access-token',
    refresh_token: 'dev-refresh-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user,
  } as Session;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isGuest, setIsGuest] = useState(false);

  useEffect(() => {
    if (DEV_AUTH_MODE) {
      (async () => {
        const guestFlag = await safeAsyncStorage.getItem(GUEST_KEY);
        setIsGuest(guestFlag === 'true');
        const serializedUser = await safeAsyncStorage.getItem(DEV_AUTH_USER_KEY);
        if (serializedUser) {
          const parsedUser = JSON.parse(serializedUser) as User;
          setUser(parsedUser);
          setSession(toDevSession(parsedUser));
        } else {
          setUser(null);
          setSession(null);
        }
        setLoading(false);
      })();
      return;
    }

    safeAsyncStorage.getItem(GUEST_KEY).then((v) => setIsGuest(v === 'true'));

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      try {
        setSession(nextSession);
        setUser(nextSession?.user ?? null);
        if (event === 'SIGNED_IN' && nextSession?.user) {
          await safeAsyncStorage.removeItem(GUEST_KEY);
          setIsGuest(false);
          try {
            await ensureProfileExists(nextSession.user.id);
          } catch (e) {
            console.warn('ensureProfileExists failed', e);
          }
        }
        if (event === 'SIGNED_OUT') {
          await safeAsyncStorage.removeItem(GUEST_KEY);
          setIsGuest(false);
        }
      } finally {
        setLoading(false);
      }
    });

    supabase.auth.getSession().then(({ data: { session: currentSession } }) => {
      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signUp = async (email: string, password: string, firstName: string, lastName: string): Promise<SignUpResult> => {
    await safeAsyncStorage.removeItem(GUEST_KEY);
    setIsGuest(false);

    if (DEV_AUTH_MODE) {
      const account: DevAccount = {
        id: `local-dev-${Date.now()}`,
        email,
        password,
        firstName,
        lastName,
      };
      const devUser = toDevUser(account);
      await safeAsyncStorage.setItem(DEV_ACCOUNT_KEY, JSON.stringify(account));
      await safeAsyncStorage.setItem(DEV_AUTH_USER_KEY, JSON.stringify(devUser));
      setUser(devUser);
      setSession(toDevSession(devUser));
      if (isMasterEmail(devUser.email)) {
        await saveMasterLogin(email.trim(), password);
      }
      return { error: null };
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          first_name: firstName,
          last_name: lastName,
        },
      },
    });
    if (error) {
      return { error: error as Error };
    }
    if (data.user) {
      await ensureProfileExists(data.user.id);
      if (isMasterEmail(data.user.email)) {
        await saveMasterLogin(email.trim(), password);
      }
    }
    // Email confirmation enabled in Supabase → session is null until user confirms.
    if (data.user && !data.session) {
      return { error: null, needsEmailConfirmation: true };
    }
    if (data.session) {
      setSession(data.session);
      setUser(data.session.user);
      setLoading(false);
    }
    return { error: null };
  };

  const signIn = async (email: string, password: string) => {
    await safeAsyncStorage.removeItem(GUEST_KEY);
    setIsGuest(false);

    if (DEV_AUTH_MODE) {
      const serialized = await safeAsyncStorage.getItem(DEV_ACCOUNT_KEY);
      if (!serialized) {
        return { error: new Error('No local dev account found. Create an account first.') };
      }
      const account = JSON.parse(serialized) as DevAccount;
      const emailMatches = account.email.toLowerCase() === email.toLowerCase();
      if (!emailMatches || account.password !== password) {
        return { error: new Error('Invalid email or password.') };
      }
      const devUser = toDevUser(account);
      await safeAsyncStorage.setItem(DEV_AUTH_USER_KEY, JSON.stringify(devUser));
      setUser(devUser);
      setSession(toDevSession(devUser));
      if (isMasterEmail(devUser.email)) {
        await saveMasterLogin(email.trim(), password);
      }
      return { error: null };
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return { error: error as Error };
    }
    if (data.session) {
      setSession(data.session);
      setUser(data.session.user);
      setLoading(false);
    }
    if (data.user) {
      await ensureProfileExists(data.user.id);
      if (isMasterEmail(data.user.email)) {
        await saveMasterLogin(email.trim(), password);
      }
    }
    return { error: null };
  };

  const signOut = async () => {
    await safeAsyncStorage.removeItem(GUEST_KEY);
    setIsGuest(false);
    if (DEV_AUTH_MODE) {
      await safeAsyncStorage.removeItem(DEV_AUTH_USER_KEY);
      setSession(null);
      setUser(null);
      return;
    }
    await supabase.auth.signOut();
  };

  const deleteAccount = async (): Promise<{ error: Error | null }> => {
    await safeAsyncStorage.removeItem(GUEST_KEY);
    setIsGuest(false);
    if (DEV_AUTH_MODE) {
      await safeAsyncStorage.removeItem(DEV_AUTH_USER_KEY);
      await safeAsyncStorage.removeItem(DEV_ACCOUNT_KEY);
      await clearMasterLogin();
      setSession(null);
      setUser(null);
      return { error: null };
    }
    if (!SUPABASE_IS_CONFIGURED) {
      return { error: new Error('Supabase is not configured.') };
    }
    const { error } = await deleteAccountForCurrentSession();
    if (error) return { error };
    await clearMasterLogin();
    setSession(null);
    setUser(null);
    return { error: null };
  };

  const signInAsGuest = async () => {
    if (!DEV_AUTH_MODE) {
      await supabase.auth.signOut();
    } else {
      await safeAsyncStorage.removeItem(DEV_AUTH_USER_KEY);
      setSession(null);
      setUser(null);
    }
    await safeAsyncStorage.setItem(GUEST_KEY, 'true');
    setIsGuest(true);
    setLoading(false);
  };

  const value: AuthContextType = {
    session,
    user,
    loading,
    isGuest,
    signUp,
    signIn,
    signOut,
    deleteAccount,
    signInAsGuest,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (ctx === undefined) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
