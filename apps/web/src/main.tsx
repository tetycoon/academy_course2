import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/query-client';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { ToastProvider } from '@/components/ui/Toast';
import { installGlobalErrorHandlers } from '@/lib/error-logger';
import { useAdminStore } from '@/store/auth-store';
import { useCustomerStore } from '@/store/customer-store';
import App from '@/App';
import '@/styles/globals.css';

installGlobalErrorHandlers();

void (async () => {
  // A browser has one refresh cookie. Restore the admin session first, then
  // only try the customer session if there is no active admin session.
  await useAdminStore.getState().hydrate();
  if (!useAdminStore.getState().admin) {
    await useCustomerStore.getState().hydrate();
  } else {
    useCustomerStore.getState().clearSession();
  }
})();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          {/* BASE_URL keeps routes correct under GitHub Pages' project
              path (/Antony-course-selling/) while staying '/' in dev. */}
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <App />
          </BrowserRouter>
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
