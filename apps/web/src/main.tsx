import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/query-client';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';
import { ToastProvider } from '@/components/ui/Toast';
import { useAdminStore } from '@/store/auth-store';
import { useCustomerStore } from '@/store/customer-store';
import App from '@/App';
import '@/styles/globals.css';

useAdminStore.getState().hydrate();
useCustomerStore.getState().hydrate();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          {/* BASE_URL keeps routes correct under GitHub Pages' project
              path (/Antony-course-selling/) while staying '/' in dev. */}
          <BrowserRouter basename={import.meta.env.BASE_URL} future={{ v7_startTransition: true }}>
            <App />
          </BrowserRouter>
        </ToastProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
