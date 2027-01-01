import type { PropsWithChildren } from 'react';
import { motion } from 'framer-motion';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

interface PageTransitionProps extends PropsWithChildren {
  className?: string;
  /** Route key — changing it replays the entrance. */
  transitionKey?: string;
}

/**
 * Global route transition: content fades and rises in, and settles back
 * slightly on exit. Rendered inside the persistent shell so the header,
 * footer and navigation never flash.
 */
export function PageTransition({ children, className, transitionKey }: PageTransitionProps) {
  const reducedMotion = useReducedMotion();

  if (reducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      key={transitionKey}
      className={className}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0.6, scale: 0.98 }}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}
