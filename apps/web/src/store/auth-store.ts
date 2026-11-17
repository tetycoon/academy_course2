import { create } from 'zustand';
import type { AdminUser } from '@/types';
import {
  ACCESS_TOKEN_KEY,
  AUTH_SESSION_EXPIRED_EVENT,
  clearAccessToken,
  httpPost,
  setAccessToken,
} from '@/lib/axios';
import {
  safeGetStorageItem,
  safeRemoveStorageItem,
  safeSetStorageItem,
} from '@/lib/safe-storage';

const ADMIN_SESSION_KEY = 'antony_admin_session';

interface AdminState {
  admin: AdminUser | null;
  isHydrated: boolean;
  setSession: (admin: AdminUser, accessToken: string) => void;
  clearSession: () => void;
  hydrate: () => Promise<void>;
}

export const useAdminStore = create<AdminState>((set) => ({
  admin: null,
  isHydrated: false,
  setSession: (admin, accessToken) => {
    safeSetStorageItem(ADMIN_SESSION_KEY, JSON.stringify(admin));
    setAccessToken(ACCESS_TOKEN_KEY, accessToken);
    set({ admin, isHydrated: true });
  },
  clearSession: () => {
    safeRemoveStorageItem(ADMIN_SESSION_KEY);
    clearAccessToken(ACCESS_TOKEN_KEY);
    set({ admin: null, isHydrated: true });
  },
  hydrate: async () => {
    const stored = safeGetStorageItem(ADMIN_SESSION_KEY);
    safeRemoveStorageItem(ACCESS_TOKEN_KEY);
    if (stored) {
      try {
        const admin = JSON.parse(stored) as AdminUser;
        if (admin?.id && admin?.email) {
          const { accessToken } = await httpPost<{ accessToken: string }>('/auth/refresh');
          setAccessToken(ACCESS_TOKEN_KEY, accessToken);
          set({ admin, isHydrated: true });
          return;
        }
      } catch {
        // The stored profile is corrupt or its HTTP-only refresh session expired.
      }
    }
    safeRemoveStorageItem(ADMIN_SESSION_KEY);
    clearAccessToken(ACCESS_TOKEN_KEY);
    set({ admin: null, isHydrated: true });
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, (event) => {
    const { accessKey } = (event as CustomEvent<{ accessKey?: string }>).detail ?? {};
    if (accessKey === ACCESS_TOKEN_KEY) {
      useAdminStore.getState().clearSession();
    }
  });
}

export const isAdminAuthenticated = (): boolean => {
  const { admin } = useAdminStore.getState();
  return !!admin;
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
