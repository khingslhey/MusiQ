import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { firebaseAuth, googleAuthProvider } from '../lib/firebase';
import { apiFetch } from '../lib/api';
import { DEFAULT_SETTINGS, type AudioSettings, type UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  settings: AudioSettings;
  loading: boolean;
  isAuthenticated: boolean;
  loginWithPassword: (identifier: string, password: string, rememberMe: boolean) => Promise<UserProfile>;
  registerWithPassword: (payload: {
    fullName: string;
    username: string;
    email: string;
    password: string;
    confirmPassword: string;
    agreedToTerms: boolean;
    avatarUrl?: string | null;
  }) => Promise<{ email: string; verificationPreviewCode?: string }>;
  verifyEmail: (email: string, code: string) => Promise<UserProfile>;
  loginWithGoogle: () => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  updateSettings: (patch: Partial<AudioSettings>) => Promise<void>;
  setDirectSession: (token: string, user: UserProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function mergeSettings(partial?: Partial<AudioSettings> | null): AudioSettings {
  return {
    playback: { ...DEFAULT_SETTINGS.playback, ...(partial?.playback || {}) },
    equalizer: { ...DEFAULT_SETTINGS.equalizer, ...(partial?.equalizer || {}) },
    background: { ...DEFAULT_SETTINGS.background, ...(partial?.background || {}) },
    appearance: { ...DEFAULT_SETTINGS.appearance, ...(partial?.appearance || {}) },
    notifications: { ...DEFAULT_SETTINGS.notifications, ...(partial?.notifications || {}) },
    privacy: { ...DEFAULT_SETTINGS.privacy, ...(partial?.privacy || {}) },
    data: { ...DEFAULT_SETTINGS.data, ...(partial?.data || {}) },
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  // Token kept strictly in React memory (never persisted to localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [guestSettings, setGuestSettings] = useState<AudioSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState<boolean>(true);

  const settings = useMemo(
    () => (user ? mergeSettings(user.settings) : guestSettings),
    [user, guestSettings]
  );

  // Apply theme & accent color globally
  useEffect(() => {
    const root = document.documentElement;
    const themePref = settings.appearance.theme;
    const prefersDark =
      typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const isDark = themePref === 'dark' || (themePref === 'system' && prefersDark);

    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }

    const accent = settings.appearance.accentColor || '#B7FF45';
    root.style.setProperty('--musiq-accent', accent);
  }, [settings.appearance.theme, settings.appearance.accentColor]);

  // Listen to Firebase Auth state (for Google Sign-In sessions)
  useEffect(() => {
    const unsubscribe = firebaseAuth.onAuthStateChanged(async (fbUser) => {
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          const res = await apiFetch<{ user: UserProfile }>('/api/auth/google', {
            method: 'POST',
            token: idToken,
          });
          setToken(idToken);
          setUser(res.user);
        } catch {
          // Ignore silent sync errors
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const setDirectSession = useCallback((newToken: string, newUser: UserProfile) => {
    setToken(newToken);
    setUser(newUser);
  }, []);

  const loginWithPassword = useCallback(async (identifier: string, password: string, rememberMe: boolean) => {
    const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password, rememberMe }),
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const registerWithPassword = useCallback(
    async (payload: {
      fullName: string;
      username: string;
      email: string;
      password: string;
      confirmPassword: string;
      agreedToTerms: boolean;
      avatarUrl?: string | null;
    }) => {
      return apiFetch<{ email: string; verificationPreviewCode?: string }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    []
  );

  const verifyEmail = useCallback(async (email: string, code: string) => {
    const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/verify-email', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const loginWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(firebaseAuth, googleAuthProvider);
    const idToken = await cred.user.getIdToken();
    const res = await apiFetch<{ user: UserProfile }>('/api/auth/google', {
      method: 'POST',
      token: idToken,
    });
    setToken(idToken);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (token && !token.includes('.')) {
        await apiFetch('/api/auth/logout', { method: 'POST', token });
      }
      if (firebaseAuth.currentUser) {
        await signOut(firebaseAuth);
      }
    } finally {
      setToken(null);
      setUser(null);
    }
  }, [token]);

  const refreshUser = useCallback(async () => {
    if (!token) return;
    const res = await apiFetch<{ user: UserProfile }>('/api/auth/me', { token });
    setUser(res.user);
  }, [token]);

  const updateSettings = useCallback(
    async (patch: Partial<AudioSettings>) => {
      const next = mergeSettings({ ...settings, ...patch });
      if (!user || !token) {
        setGuestSettings(next);
        return;
      }
      setUser((prev) => (prev ? { ...prev, settings: next } : prev));
      try {
        const res = await apiFetch<{ user: UserProfile }>('/api/auth/me', {
          method: 'PATCH',
          token,
          body: JSON.stringify({ settings: next }),
        });
        setUser(res.user);
      } catch {
        // Keep optimistic UI state on transient failure
      }
    },
    [settings, user, token]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        settings,
        loading,
        isAuthenticated: Boolean(user),
        loginWithPassword,
        registerWithPassword,
        verifyEmail,
        loginWithGoogle,
        logout,
        refreshUser,
        updateSettings,
        setDirectSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
