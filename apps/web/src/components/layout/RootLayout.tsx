import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';
import { useAuth } from '@/hooks/use-auth';
import { useAuthStore } from '@/store/auth-store';

export function RootLayout() {
  const { fetchUser } = useAuth();

  // Resolve the initial auth state once, so protected routes and the login
  // form don't stay in their loading state forever.
  useEffect(() => {
    if (localStorage.getItem('accessToken')) {
      fetchUser();
    } else {
      useAuthStore.getState().setLoading(false);
    }
  }, [fetchUser]);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
