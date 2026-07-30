import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/lib/axios';
import { useAuthStore } from '@/store/auth-store';
import type { User, LoginInput } from '@/types';

export function useAuth() {
  const navigate = useNavigate();
  const { user, isAuthenticated, isLoading, setUser, logout: storeLogout, setLoading } = useAuthStore();

  const login = useCallback(async (input: LoginInput) => {
    setLoading(true);
    try {
      const { data } = await api.post<{ user: User; accessToken: string }>('/auth/login', input);
      localStorage.setItem('accessToken', data.accessToken);
      setUser(data.user);
      navigate('/dashboard');
    } finally {
      setLoading(false);
    }
  }, [navigate, setUser, setLoading]);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    } finally {
      storeLogout();
      navigate('/login');
    }
  }, [storeLogout, navigate]);

  const fetchUser = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<User>('/auth/me');
      setUser(data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [setUser, setLoading]);

  return { user, isAuthenticated, isLoading, login, logout, fetchUser };
}
