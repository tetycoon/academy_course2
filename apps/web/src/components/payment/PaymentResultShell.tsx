import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { ResultBadge } from './ResultBadge';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

interface PaymentResultShellProps {
  tone: 'success' | 'error' | 'neutral';
  title: string;
  description: ReactNode;
  children?: ReactNode;
  /** Primary and secondary actions, rendered as plain HTML controls. */
  actions: ReactNode;
  footer?: ReactNode;
}

/** Shared frame for the three payment outcome pages. */
export function PaymentResultShell({
  tone,
  title,
  description,
  children,
  actions,
  footer,
}: PaymentResultShellProps) {
  const reducedMotion = useReducedMotion();

  const rise = (delay: number) =>
    reducedMotion
      ? {}
      : {
          initial: { opacity: 0, y: 14 },
          animate: { opacity: 1, y: 0 },
          transition: { delay, duration: 0.45, ease: [0.16, 1, 0.3, 1] as const },
        };

  return (
    <div className="relative isolate min-h-[calc(100vh-4rem)] overflow-hidden bg-hero-light">
      <div className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-brand-200/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-10 h-72 w-72 rounded-full bg-violet-200/20 blur-3xl" />

      <div className="container-page flex min-h-[calc(100vh-4rem)] items-center justify-center py-16">
        <motion.div
          className="w-full max-w-md"
          initial={reducedMotion ? false : { opacity: 0, scale: 0.97, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.55, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="card-glass overflow-hidden p-8 text-center sm:p-10">
            <ResultBadge tone={tone} />

            <motion.h1
              className="mt-7 text-2xl font-bold tracking-tight text-slate-900"
              {...rise(0.7)}
            >
              {title}
            </motion.h1>

            <motion.p className="mt-3 text-sm leading-6 text-slate-600" {...rise(0.78)}>
              {description}
            </motion.p>

            {children && (
              <motion.div className="mt-7 text-left" {...rise(0.86)}>
                {children}
              </motion.div>
            )}

            <motion.div className="mt-8 space-y-3" {...rise(0.94)}>
              {actions}
            </motion.div>

            {footer && (
              <motion.div className="mt-7 text-xs text-slate-400" {...rise(1.02)}>
                {footer}
              </motion.div>
            )}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
