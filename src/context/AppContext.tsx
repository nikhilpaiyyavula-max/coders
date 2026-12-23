import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../services/api';
import type { StudentProfile, ThemeMode, UserAccount } from '../types/studyai';

export type AppRoute =
  | 'dashboard'
  | 'tutor'
  | 'rag'
  | 'planner'
  | 'courses'
  | 'projects'
  | 'notes'
  | 'assessments'
  | 'analytics'
  | 'profile';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  user: UserAccount | null;
  authLoading: boolean;
  aiConfigured: boolean;
  theme: ThemeMode;
  route: AppRoute;
  setRoute: (route: AppRoute) => void;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  setUser: (user: UserAccount | null) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<Omit<StudentProfile, 'email'>>) => Promise<void>;
  toasts: ToastItem[];
  notify: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  dashboardRevision: number;
  bumpDashboard: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const THEME_STORAGE_KEY = 'studyai_theme_pref';

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  return stored === 'light' ? 'light' : 'dark';
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [theme, setThemeState] = useState<ThemeMode>(getInitialTheme);
  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [dashboardRevision, setDashboardRevision] = useState(0);

  const applyThemeClass = useCallback((mode: ThemeMode) => {
    const root = document.documentElement;
    if (mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // ignore storage restrictions
    }
  }, []);

  useEffect(() => {
    applyThemeClass(theme);
  }, [theme, applyThemeClass]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (message: string, type: ToastItem['type'] = 'info') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: UserAccount | null; aiConfigured: boolean }>('/api/auth/session');
      setUser(data.user);
      setAiConfigured(Boolean(data.aiConfigured));
      if (data.user && (data.user.profile.theme === 'light' || data.user.profile.theme === 'dark')) {
        setThemeState(data.user.profile.theme);
      }
    } catch {
      setUser(null);
      setAiConfigured(false);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const updateProfile = useCallback(async (patch: Partial<Omit<StudentProfile, 'email'>>) => {
    const res = await apiFetch<{ user: UserAccount }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    setUser(res.user);
  }, []);

  const setTheme = useCallback(
    (mode: ThemeMode) => {
      setThemeState(mode);
      if (user) {
        void updateProfile({ theme: mode }).catch(() => {
          // keep local toggle even if transient save fails
        });
      }
    },
    [user, updateProfile]
  );

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // clear local state regardless
    }
    setUser(null);
    setRoute('dashboard');
    notify('Signed out of StudyAI.', 'info');
  }, [notify]);

  const bumpDashboard = useCallback(() => {
    setDashboardRevision((r) => r + 1);
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        aiConfigured,
        theme,
        route,
        setRoute,
        setTheme,
        toggleTheme,
        setUser,
        refreshUser,
        logout,
        updateProfile,
        toasts,
        notify,
        dismissToast,
        dashboardRevision,
        bumpDashboard,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
