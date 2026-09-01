import type { PropsWithChildren } from 'react';
import { Reveal } from './Reveal';

interface ScrollRevealProps extends PropsWithChildren {
  className?: string;
  delay?: number;
}

/**
 * Backwards-compatible alias for {@link Reveal}. Prefer importing `Reveal`
 * directly in new code — it exposes direction, distance, scale and rotate.
 */
export function ScrollReveal({ children, className, delay = 0 }: ScrollRevealProps) {
  return (
    <Reveal className={className} delay={delay}>
      {children}
    </Reveal>
  );
}
