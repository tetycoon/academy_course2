import { useRef } from 'react';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { Scroll3D } from '@/components/motion/Scroll3D';
import { StaggerGroup, StaggerItem } from '@/components/motion/Stagger';
import { TiltCard } from '@/components/motion/TiltCard';
import { Icon, type IconName } from '@/components/ui/Icon';
import { WhyUsVideoBackground } from './WhyUsVideoBackground';

interface Feature {
  icon: IconName;
  title: string;
  description: string;
  tint: string;
  iconTint: string;
}

const FEATURES: Feature[] = [
  {
    icon: 'academic',
    title: 'Expert Instructors',
    description:
      'Learn directly from industry professionals with years of real-world experience.',
    tint: 'bg-surface-brand',
    iconTint: 'text-brand-600',
  },
  {
    icon: 'layers',
    title: 'Structured Learning',
    description: 'Curriculum designed in logical steps so every concept builds on the last.',
    tint: 'bg-surface-violet',
    iconTint: 'text-violet-600',
  },
  {
    icon: 'calendar',
    title: 'Live Batches',
    description: 'Join scheduled live sessions and ask questions in real time.',
    tint: 'bg-surface-cyan',
    iconTint: 'text-cyan-600',
  },
  {
    icon: 'award',
    title: 'Verified Certificates',
    description: 'Earn shareable certificates that prove the skills you have mastered.',
    tint: 'bg-surface-pink',
    iconTint: 'text-pink-600',
  },
  {
    icon: 'lock-open',
    title: 'Lifetime Access',
    description: 'Watch lectures and materials forever, at your own pace and schedule.',
    tint: 'bg-emerald-50',
    iconTint: 'text-emerald-600',
  },
  {
    icon: 'support',
    title: 'Dedicated Support',
    description: 'Get help from mentors and support staff whenever you are stuck.',
    tint: 'bg-amber-50',
    iconTint: 'text-amber-600',
  },
];

export function WhyUs() {
  const sectionRef = useRef<HTMLElement>(null);

  return (
    <section ref={sectionRef} className="section-pad relative overflow-hidden">
      <WhyUsVideoBackground sectionRef={sectionRef} />

      <div className="container-page">
        <SectionHeading
          eyebrow="Why us"
          title="Why learn with us"
          subtitle="Everything you need to go from beginner to job-ready."
        />

        <Scroll3D preset="rise" className="mt-12">
          <StaggerGroup className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <StaggerItem key={feature.title}>
                <TiltCard
                  intensity={3}
                  lift={6}
                  scale={1.015}
                  className="group h-full rounded-surface border border-slate-200/70 bg-white p-6 shadow-soft transition-shadow duration-300 hover:shadow-lift"
                >
                  <span
                    className={`relative flex h-12 w-12 items-center justify-center rounded-panel ${feature.tint} ${feature.iconTint} transition-transform duration-300 group-hover:[transform:translateZ(18px)]`}
                  >
                    <span className="pointer-events-none absolute inset-0 rounded-panel opacity-0 shadow-glow-blue transition-opacity duration-300 group-hover:opacity-60" />
                    <Icon name={feature.icon} size={22} />
                  </span>
                  <h3 className="mt-5 text-base font-semibold text-slate-900">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-500">{feature.description}</p>
                </TiltCard>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </Scroll3D>
      </div>
    </section>
  );
}
