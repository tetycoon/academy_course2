import { create } from 'zustand';
import type { AdminUser } from '@/types';
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from '@/lib/axios';

const ADMIN_SESSION_KEY = 'antony_admin_session';

interface AdminState {
  admin: AdminUser | null;
  isHydrated: boolean;
  setSession: (admin: AdminUser, accessToken: string, refreshToken: string) => void;
  clearSession: () => void;
  hydrate: () => void;
}

export const useAdminStore = create<AdminState>((set) => ({
  admin: null,
  isHydrated: false,
  setSession: (admin, accessToken, refreshToken) => {
    localStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify(admin));
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    set({ admin, isHydrated: true });
  },
  clearSession: () => {
    localStorage.removeItem(ADMIN_SESSION_KEY);
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    set({ admin: null, isHydrated: true });
  },
  hydrate: () => {
    const stored = localStorage.getItem(ADMIN_SESSION_KEY);
    const token = localStorage.getItem(ACCESS_TOKEN_KEY);
    if (stored && token) {
      try {
        const admin = JSON.parse(stored) as AdminUser;
        if (admin?.id && admin?.email) {
          set({ admin, isHydrated: true });
          return;
        }
      } catch {
        // corrupt storage, fall through to cleanup
      }
    }
    localStorage.removeItem(ADMIN_SESSION_KEY);
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    set({ admin: null, isHydrated: true });
  },
}));

export const isAdminAuthenticated = (): boolean => {
  const { admin } = useAdminStore.getState();
  return !!admin && !!localStorage.getItem(ACCESS_TOKEN_KEY);
};

interface OtpState {
  email: string | null;
  verified: boolean;
  start: (email: string) => void;
  markVerified: () => void;
  reset: () => void;
}

export const useOtpStore = create<OtpState>((set) => ({
  email: null,
  verified: false,
  start: (email) => set({ email, verified: false }),
  markVerified: () => set({ verified: true }),
  reset: () => set({ email: null, verified: false }),
}));
