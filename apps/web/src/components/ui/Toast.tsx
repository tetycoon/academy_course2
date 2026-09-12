import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

type ToastKind = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastContextValue {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const KIND_STYLES: Record<ToastKind, { wrapper: string; icon: string; name: IconName }> = {
  success: {
    wrapper: 'border-emerald-200/80 bg-white text-emerald-900',
    icon: 'bg-emerald-50 text-emerald-600',
    name: 'check-circle',
  },
  error: {
    wrapper: 'border-red-200/80 bg-white text-red-900',
    icon: 'bg-red-50 text-red-600',
    name: 'x',
  },
  info: {
    wrapper: 'border-brand-200/80 bg-white text-brand-900',
    icon: 'bg-brand-50 text-brand-600',
    name: 'bell',
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const reducedMotion = useReducedMotion();

  const removeToast = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (kind: ToastKind, message: string) => {
      const id = nextId.current;
      nextId.current += 1;
      setToasts((current) => [...current, { id, kind, message }]);
      window.setTimeout(() => removeToast(id), 4000);
    },
    [removeToast],
  );

  const value = useMemo<ToastContextValue>(
    () => ({
      success: (message) => push('success', message),
      error: (message) => push('error', message),
      info: (message) => push('info', message),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[9999] flex flex-col items-center gap-2 px-4">
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const styles = KIND_STYLES[toast.kind];
            return (
              <motion.div
                key={toast.id}
                role="status"
                aria-live="polite"
                layout={!reducedMotion}
                initial={reducedMotion ? false : { opacity: 0, y: 20, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={reducedMotion ? undefined : { opacity: 0, y: 10, scale: 0.97 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className={`pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-panel border px-4 py-3 shadow-lift backdrop-blur ${styles.wrapper}`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-soft ${styles.icon}`}
                >
                  <Icon name={styles.name} size={16} />
                </span>
                <p className="text-sm font-medium text-slate-800">{toast.message}</p>
                <button
                  type="button"
                  onClick={() => removeToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="ml-auto shrink-0 rounded-soft p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                >
                  <Icon name="x" size={14} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
