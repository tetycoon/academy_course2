import { motion } from 'framer-motion';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

type ResultTone = 'success' | 'error' | 'neutral';

interface ResultBadgeProps {
  tone: ResultTone;
}

const TONES: Record<
  ResultTone,
  { ring: string; fill: string; stroke: string; particle: string; halo: string }
> = {
  success: {
    ring: 'border-emerald-200',
    fill: 'bg-emerald-50',
    stroke: '#22c55e',
    particle: 'bg-emerald-400',
    halo: 'bg-emerald-400/20',
  },
  error: {
    ring: 'border-red-200',
    fill: 'bg-red-50',
    stroke: '#ef4444',
    particle: 'bg-red-400',
    halo: 'bg-red-400/20',
  },
  neutral: {
    ring: 'border-slate-200',
    fill: 'bg-slate-50',
    stroke: '#64748b',
    particle: 'bg-slate-300',
    halo: 'bg-slate-400/15',
  },
};

const PARTICLE_COUNT = 12;

/**
 * The payment-result reveal:
 *
 *   dot → circle → mark → particles → card
 *
 * Success bursts; failure and cancellation stop before the particles so the
 * moment stays sober. Reduced motion renders the final state immediately.
 */
export function ResultBadge({ tone }: ResultBadgeProps) {
  const reducedMotion = useReducedMotion();
  const style = TONES[tone];
  const burst = tone === 'success';

  if (reducedMotion) {
    return (
      <div
        className={`mx-auto flex h-20 w-20 items-center justify-center rounded-full border-2 ${style.ring} ${style.fill}`}
      >
        <Mark tone={tone} stroke={style.stroke} animate={false} />
      </div>
    );
  }

  return (
    <div className="relative mx-auto h-20 w-20">
      {/* Halo */}
      <motion.span
        className={`absolute inset-0 rounded-full ${style.halo} blur-xl`}
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1.4, opacity: 1 }}
        transition={{ delay: 0.35, duration: 0.6, ease: 'easeOut' }}
      />

      {/* 1 — the dot, 2 — expands into the circle */}
      <motion.div
        className={`absolute inset-0 flex items-center justify-center rounded-full border-2 ${style.ring} ${style.fill}`}
        initial={{ scale: 0.12, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.55, ease: [0.34, 1.56, 0.64, 1] }}
      >
        {/* 3 — the mark draws itself */}
        <Mark tone={tone} stroke={style.stroke} animate />
      </motion.div>

      {/* 4 — particles */}
      {burst &&
        Array.from({ length: PARTICLE_COUNT }).map((_, index) => {
          const angle = (index / PARTICLE_COUNT) * Math.PI * 2;
          const distance = 52 + (index % 3) * 9;
          return (
            <motion.span
              key={index}
              className={`absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full ${style.particle}`}
              initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
              animate={{
                x: Math.cos(angle) * distance,
                y: Math.sin(angle) * distance,
                opacity: [0, 1, 0],
                scale: [0.4, 1, 0.5],
              }}
              transition={{ delay: 0.62 + (index % 4) * 0.035, duration: 0.85, ease: 'easeOut' }}
            />
          );
        })}
    </div>
  );
}

function Mark({
  tone,
  stroke,
  animate,
}: {
  tone: ResultTone;
  stroke: string;
  animate: boolean;
}) {
  const shared = {
    fill: 'none',
    stroke,
    strokeWidth: 2.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  const draw = animate
    ? {
        initial: { pathLength: 0, opacity: 0 },
        animate: { pathLength: 1, opacity: 1 },
        transition: { delay: 0.42, duration: 0.45, ease: 'easeOut' as const },
      }
    : {};

  return (
    <svg viewBox="0 0 24 24" className="h-9 w-9" aria-hidden="true">
      {tone === 'success' ? (
        <motion.path d="m5.5 12.5 4.2 4.2L18.5 7.8" {...shared} {...draw} />
      ) : (
        <>
          <motion.path d="m7.5 7.5 9 9" {...shared} {...draw} />
          <motion.path
            d="m16.5 7.5-9 9"
            {...shared}
            {...(animate
              ? {
                  initial: { pathLength: 0, opacity: 0 },
                  animate: { pathLength: 1, opacity: 1 },
                  transition: { delay: 0.56, duration: 0.4, ease: 'easeOut' as const },
                }
              : {})}
          />
        </>
      )}
    </svg>
  );
}
