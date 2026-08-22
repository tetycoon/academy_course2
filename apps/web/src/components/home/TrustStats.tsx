import { CountUp } from '@/components/motion/CountUp';
import { Scroll3D } from '@/components/motion/Scroll3D';
import { StaggerGroup, StaggerItem } from '@/components/motion/Stagger';

const STATS = [
  { value: 25, suffix: '+', label: 'Expert-led courses', accent: 'from-brand-500 to-brand-600' },
  { value: 4000, suffix: '+', label: 'Students trained', accent: 'from-violet-500 to-violet-600' },
  { value: 100, suffix: '%', label: 'Verified certificates', accent: 'from-cyan-500 to-cyan-600' },
  { value: 24, suffix: '/7', label: 'Lifetime access', accent: 'from-pink-500 to-pink-600' },
];

const formatCompact = (value: number) =>
  value >= 1000 ? `${Math.round(value / 100) / 10}k` : Math.round(value).toString();

/**
 * The trust band directly beneath the hero. Numbers count up once on entry
 * and are plain text for screen readers and crawlers.
 */
export function TrustStats() {
  return (
    <section className="relative border-y border-slate-200/70 bg-white/70 py-10 backdrop-blur">
      <div className="container-page">
        <Scroll3D preset="depth" intensity={0.85}>
          <StaggerGroup className="grid grid-cols-2 gap-6 sm:gap-8 lg:grid-cols-4" step={0.07}>
            {STATS.map((stat) => (
              <StaggerItem key={stat.label} distance={20}>
                <div className="group text-center lg:text-left">
                  <div
                    className={`mx-auto mb-3 h-1 w-10 rounded-full bg-gradient-to-r ${stat.accent} lg:mx-0`}
                  />
                  <p className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                    <CountUp
                      value={stat.value}
                      suffix={stat.suffix}
                      format={stat.value >= 1000 ? formatCompact : undefined}
                    />
                  </p>
                  <p className="mt-1.5 text-sm text-slate-500">{stat.label}</p>
                </div>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </Scroll3D>
      </div>
    </section>
  );
}
