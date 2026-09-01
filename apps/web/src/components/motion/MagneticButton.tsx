import type { PropsWithChildren, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValue, useSpring } from 'framer-motion';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';

interface MagneticButtonProps extends PropsWithChildren {
  className?: string;
  /** Renders a react-router Link when set, otherwise a real <button>. */
  to?: string;
  href?: string;
  type?: 'button' | 'submit';
  onClick?: () => void;
  disabled?: boolean;
  /** Pull strength in pixels. */
  strength?: number;
  ariaLabel?: string;
}

/**
 * A CTA that leans very slightly toward the cursor. Pointer-only sugar:
 * touch devices and reduced-motion users get a plain, fully accessible control.
 */
export function MagneticButton({
  children,
  className = '',
  to,
  href,
  type = 'button',
  onClick,
  disabled,
  strength = 6,
  ariaLabel,
}: MagneticButtonProps) {
  const { isCoarsePointer, prefersReducedMotion } = useDeviceCapabilities();
  const enabled = !isCoarsePointer && !prefersReducedMotion && !disabled;

  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 220, damping: 20, mass: 0.4 });
  const springY = useSpring(y, { stiffness: 220, damping: 20, mass: 0.4 });

  const handlers = enabled
    ? {
        onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
          const rect = event.currentTarget.getBoundingClientRect();
          x.set(((event.clientX - rect.left) / rect.width - 0.5) * strength * 2);
          y.set(((event.clientY - rect.top) / rect.height - 0.5) * strength * 2);
        },
        onPointerLeave: () => {
          x.set(0);
          y.set(0);
        },
      }
    : {};

  const style = { x: springX, y: springY };
  const content: ReactNode = children;

  if (to) {
    return (
      <motion.span style={style} className="inline-flex" {...handlers}>
        <Link to={to} className={className} aria-label={ariaLabel}>
          {content}
        </Link>
      </motion.span>
    );
  }

  if (href) {
    return (
      <motion.span style={style} className="inline-flex" {...handlers}>
        <a href={href} className={className} aria-label={ariaLabel}>
          {content}
        </a>
      </motion.span>
    );
  }

  return (
    <motion.button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={className}
      aria-label={ariaLabel}
      style={style}
      {...handlers}
    >
      {content}
    </motion.button>
  );
}
