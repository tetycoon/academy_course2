import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';
import { Loading } from '@/components/ui/Loading';
import { PageTransition } from '@/components/motion/PageTransition';
import { ScrollProgress } from '@/components/motion/ScrollProgress';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { routeTransitionKey } from '@/lib/route-transition';

export function RootLayout() {
  const location = useLocation();
  /* Deliberately NOT the raw pathname — see routeTransitionKey. Keying on it
     would remount the admin and portal shells on every sub-route click. */
  const transitionKey = routeTransitionKey(location.pathname);

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <ScrollProgress />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-soft focus:bg-brand-600 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <Header />

      {/* Suspense sits on the outlet, not the shell, so the header and footer
          stay on screen during the first lazy-route navigation. */}
      <main id="main-content" className="flex-1">
        <ErrorBoundary>
          <Suspense fallback={<Loading fullHeight text="Loading…" />}>
            <PageTransition transitionKey={transitionKey}>
              <Outlet />
            </PageTransition>
          </Suspense>
        </ErrorBoundary>
      </main>

      <Footer />
    </div>
  );
}
