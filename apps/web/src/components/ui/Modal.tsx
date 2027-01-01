import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Icon } from '@/components/ui/Icon';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { FormErrorSummary } from '@/components/ui/FormErrorSummary';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  maxWidth?: string;
  bodyClassName?: string;
  error?: unknown;
  onClearError?: () => void;
}

export function Modal({
  open,
  onClose,
  title,
  children,
  maxWidth = 'max-w-md',
  bodyClassName = '',
  error,
  onClearError,
}: ModalProps) {
  const reducedMotion = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();

  // Consumers commonly create onClose inline. Keep the newest callback without
  // treating that identity change as a reason to reset dialog focus.
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) {
      return;
    }

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';

    // Move focus into the dialog so keyboard users aren't left behind it.
    const focusTimer = window.setTimeout(() => panelRef.current?.focus(), 0);

    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  /* Rendered into <body> so the overlay is never trapped inside a transformed
     ancestor (page transitions, tilt cards) — `position: fixed` is relative to
     the nearest transformed ancestor, not the viewport. */
  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <motion.div
            className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.2 }}
          />

          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            className={`relative flex max-h-[90vh] w-full flex-col overflow-hidden rounded-surface border border-slate-200/70 bg-white shadow-depth outline-none ${maxWidth}`}
            initial={reducedMotion ? false : { opacity: 0, y: 18, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
          >
            {title && (
              <div className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-100 px-6 py-4">
                <h2 id={titleId} className="text-lg font-semibold text-slate-900">
                  {title}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close dialog"
                  className="rounded-soft p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
                >
                  <Icon name="x" size={18} />
                </button>
              </div>
            )}
            {Boolean(error) && (
              <div className="border-b border-slate-100 px-6 py-3">
                <FormErrorSummary error={error} onDismiss={onClearError} />
              </div>
            )}
            <div className={`overflow-y-auto px-6 py-5 ${bodyClassName}`}>{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
