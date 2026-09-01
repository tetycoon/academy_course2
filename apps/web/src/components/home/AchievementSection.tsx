import { motion } from 'framer-motion';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { AchievementBadge, type Achievement } from '@/components/portal/AchievementBadge';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

/**
 * What every learner unlocks on Antony — not a specific visitor's history
 * (nobody is signed in on the public homepage), so every badge here is
 * framed as a real platform capability rather than a fabricated personal
 * stat. `earned: true` throughout is deliberate: these are promises the
 * platform keeps for every graduate, not a claim about "you" specifically.
 */
const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'certificate',
    title: 'Verified certificate',
    description: 'Earn a certificate you can share and verify publicly.',
    icon: 'award',
    earned: true,
    gradient: 'from-brand-500 to-brand-600',
  },
  {
    id: 'live-recorded',
    title: 'Live + recorded',
    description: 'Join live batches or catch every lesson on your own time.',
    icon: 'video',
    earned: true,
    gradient: 'from-violet-500 to-violet-600',
  },
  {
    id: 'mentorship',
    title: 'Expert mentorship',
    description: 'Learn directly from working industry trainers.',
    icon: 'academic',
    earned: true,
    gradient: 'from-cyan-500 to-cyan-600',
  },
  {
    id: 'lifetime-access',
    title: 'Lifetime access',
    description: 'Every lesson you enrol in stays yours, for good.',
    icon: 'lock-open',
    earned: true,
    gradient: 'from-sky-500 to-blue-600',
  },
  {
    id: 'community',
    title: 'A real community',
    description: '4,000+ learners already building with Tech Tycoon Academy.',
    icon: 'users',
    earned: true,
    gradient: 'from-pink-500 to-pink-600',
  },
];

export function AchievementSection() {
  const reducedMotion = useReducedMotion();

  return (
    <section className="section-pad bg-aurora">
      <div className="container-page">
        <SectionHeading
          eyebrow="What you unlock"
          title="Every course builds toward something real"
          subtitle="Not badges for their own sake — the outcomes every Tech Tycoon Academy learner works toward."
        />

        <div className="mt-14 grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-5">
          {ACHIEVEMENTS.map((achievement, index) => (
            <motion.div
              key={achievement.id}
              initial={reducedMotion ? false : { opacity: 0, scale: 0.3, rotateY: -180 }}
              whileInView={{ opacity: 1, scale: 1, rotateY: 0 }}
              viewport={{ once: true, amount: 0.4 }}
              transition={{
                duration: reducedMotion ? 0 : 0.7,
                delay: reducedMotion ? 0 : index * 0.09,
                ease: [0.16, 1, 0.3, 1],
              }}
              style={{ transformPerspective: 700 }}
            >
              <AchievementBadge achievement={achievement} />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
