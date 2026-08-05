import { create } from 'zustand';
import type { CustomerProfile } from '@/types';
import {
  CUSTOMER_ACCESS_TOKEN_KEY,
  CUSTOMER_REFRESH_TOKEN_KEY,
} from '@/lib/axios';

const CUSTOMER_SESSION_KEY = 'antony_customer_session';

interface CustomerState {
  customer: CustomerProfile | null;
  isHydrated: boolean;
  setSession: (
    customer: CustomerProfile,
    accessToken: string,
    refreshToken: string,
  ) => void;
  setCustomer: (customer: CustomerProfile) => void;
  clearSession: () => void;
  hydrate: () => void;
}

export const useCustomerStore = create<CustomerState>((set) => ({
  customer: null,
  isHydrated: false,
  setSession: (customer, accessToken, refreshToken) => {
    localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify(customer));
    localStorage.setItem(CUSTOMER_ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(CUSTOMER_REFRESH_TOKEN_KEY, refreshToken);
    set({ customer, isHydrated: true });
  },
  setCustomer: (customer) => {
    localStorage.setItem(CUSTOMER_SESSION_KEY, JSON.stringify(customer));
    set({ customer });
  },
  clearSession: () => {
    localStorage.removeItem(CUSTOMER_SESSION_KEY);
    localStorage.removeItem(CUSTOMER_ACCESS_TOKEN_KEY);
    localStorage.removeItem(CUSTOMER_REFRESH_TOKEN_KEY);
    set({ customer: null, isHydrated: true });
  },
  hydrate: () => {
    const stored = localStorage.getItem(CUSTOMER_SESSION_KEY);
    const token = localStorage.getItem(CUSTOMER_ACCESS_TOKEN_KEY);
    if (stored && token) {
      try {
        const customer = JSON.parse(stored) as CustomerProfile;
        if (customer?.id && customer?.email) {
          set({ customer, isHydrated: true });
          return;
        }
      } catch {
        // corrupt storage, fall through to cleanup
      }
    }
    localStorage.removeItem(CUSTOMER_SESSION_KEY);
    localStorage.removeItem(CUSTOMER_ACCESS_TOKEN_KEY);
    localStorage.removeItem(CUSTOMER_REFRESH_TOKEN_KEY);
    set({ customer: null, isHydrated: true });
  },
}));

export const isCustomerAuthenticated = (): boolean => {
  const { customer } = useCustomerStore.getState();
  return !!customer && !!localStorage.getItem(CUSTOMER_ACCESS_TOKEN_KEY);
};
