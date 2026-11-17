import { create } from 'zustand';
import type { CustomerProfile } from '@/types';
import {
  CUSTOMER_ACCESS_TOKEN_KEY,
  AUTH_SESSION_EXPIRED_EVENT,
  clearAccessToken,
  setAccessToken,
} from '@/lib/axios';
import { customerHttpPost } from '@/lib/customer-axios';
import {
  safeGetStorageItem,
  safeRemoveStorageItem,
  safeSetStorageItem,
} from '@/lib/safe-storage';

const CUSTOMER_SESSION_KEY = 'antony_customer_session';

interface CustomerState {
  customer: CustomerProfile | null;
  isHydrated: boolean;
  setSession: (
    customer: CustomerProfile,
    accessToken: string,
  ) => void;
  setCustomer: (customer: CustomerProfile) => void;
  clearSession: () => void;
  hydrate: () => Promise<void>;
}

export const useCustomerStore = create<CustomerState>((set) => ({
  customer: null,
  isHydrated: false,
  setSession: (customer, accessToken) => {
    safeSetStorageItem(CUSTOMER_SESSION_KEY, JSON.stringify(customer));
    setAccessToken(CUSTOMER_ACCESS_TOKEN_KEY, accessToken);
    set({ customer, isHydrated: true });
  },
  setCustomer: (customer) => {
    safeSetStorageItem(CUSTOMER_SESSION_KEY, JSON.stringify(customer));
    set({ customer });
  },
  clearSession: () => {
    safeRemoveStorageItem(CUSTOMER_SESSION_KEY);
    clearAccessToken(CUSTOMER_ACCESS_TOKEN_KEY);
    set({ customer: null, isHydrated: true });
  },
  hydrate: async () => {
    const stored = safeGetStorageItem(CUSTOMER_SESSION_KEY);
    safeRemoveStorageItem(CUSTOMER_ACCESS_TOKEN_KEY);
    if (stored) {
      try {
        const customer = JSON.parse(stored) as CustomerProfile;
        if (customer?.id && customer?.email) {
          const { accessToken } = await customerHttpPost<{ accessToken: string }>('/auth/refresh');
          setAccessToken(CUSTOMER_ACCESS_TOKEN_KEY, accessToken);
          set({ customer, isHydrated: true });
          return;
        }
      } catch {
        // The stored profile is corrupt or its HTTP-only refresh session expired.
      }
    }
    safeRemoveStorageItem(CUSTOMER_SESSION_KEY);
    clearAccessToken(CUSTOMER_ACCESS_TOKEN_KEY);
    set({ customer: null, isHydrated: true });
  },
}));

if (typeof window !== 'undefined') {
  window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, (event) => {
    const { accessKey } = (event as CustomEvent<{ accessKey?: string }>).detail ?? {};
    if (accessKey === CUSTOMER_ACCESS_TOKEN_KEY) {
      useCustomerStore.getState().clearSession();
    }
  });
}

export const isCustomerAuthenticated = (): boolean => {
  const { customer } = useCustomerStore.getState();
  return !!customer;
};
