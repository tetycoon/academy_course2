import { motion } from 'framer-motion';
import { Icon, type IconName } from '@/components/ui/Icon';
import { useDeviceCapabilities } from '@/hooks/use-device-capabilities';

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: IconName;
  /** Derived from the learner's real enrolment and certificate data. */
  earned: boolean;
  gradient: string;
}

interface AchievementBadgeProps {
  achievement: Achievement;
}

/**
 * A medal that flips on hover. Locked badges stay visible but muted so the
 * learner can see what is still ahead of them — nothing here is invented,
 * every badge is derived from real progress data.
 */
export function AchievementBadge({ achievement }: AchievementBadgeProps) {
  const { isCoarsePointer, prefersReducedMotion } = useDeviceCapabilities();
  const canFlip = !isCoarsePointer && !prefersReducedMotion;

  return (
    <div
      className="group flex flex-col items-center text-center"
      title={achievement.description}
    >
      <motion.div
        className="relative [transform-style:preserve-3d]"
        whileHover={canFlip ? { rotateY: 360, scale: 1.08 } : undefined}
        transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        style={{ transformPerspective: 800 }}
      >
        <span
          className={`flex h-16 w-16 items-center justify-center rounded-full text-white shadow-lift transition-opacity ${
            achievement.earned
              ? `bg-gradient-to-br ${achievement.gradient}`
              : 'bg-slate-200 text-slate-400 opacity-70'
          }`}
        >
          <Icon name={achievement.icon} size={26} />
        </span>

        {achievement.earned && (
          <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white">
            <Icon name="check" size={12} />
          </span>
        )}
      </motion.div>

      <p
        className={`mt-3 text-xs font-semibold ${
          achievement.earned ? 'text-slate-900' : 'text-slate-400'
        }`}
      >
        {achievement.title}
      </p>
      <p className="mt-0.5 text-[11px] leading-4 text-slate-400">{achievement.description}</p>
    </div>
  );
}
