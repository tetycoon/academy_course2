import { useEffect, useRef, useState } from 'react';
import { useInView } from 'framer-motion';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

interface CountUpProps {
  value: number;
  /** Milliseconds for the full count. */
  duration?: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  /** Formats the final number (e.g. currency). Overrides decimals. */
  format?: (value: number) => string;
}

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * Counts a KPI up once it scrolls into view. Reduced-motion users see the
 * final value immediately — the number itself is never hidden.
 */
export function CountUp({
  value,
  duration = 1100,
  decimals = 0,
  prefix = '',
  suffix = '',
  className,
  format,
}: CountUpProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reducedMotion = useReducedMotion();
  const [display, setDisplay] = useState(reducedMotion ? value : 0);

  useEffect(() => {
    if (reducedMotion) {
      setDisplay(value);
      return undefined;
    }
    if (!inView) return undefined;

    let frame = 0;
    let start: number | null = null;

    const tick = (timestamp: number) => {
      if (start === null) start = timestamp;
      const progress = Math.min(1, (timestamp - start) / duration);
      setDisplay(value * easeOut(progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [duration, inView, reducedMotion, value]);

  const text = format ? format(display) : display.toFixed(decimals);

  return (
    <span ref={ref} className={className}>
      {prefix}
      {text}
      {suffix}
    </span>
  );
}
