import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Reveal } from '@/components/motion/Reveal';
import { Icon, type IconName } from '@/components/ui/Icon';
import { BrandMark } from '@/components/ui/BrandMark';

const SHOWCASE_STATS: Array<{ value: string; label: string }> = [
  { value: '25+', label: 'Expert-led courses' },
  { value: '4,000+', label: 'Students trained' },
  { value: '100%', label: 'Verified certificates' },
];

interface AuthShellProps {
  title: string;
  subtitle: string;
  /** Short marketing points shown beside the form on large screens. */
  highlights?: Array<{ icon: IconName; text: string }>;
  /** Small badge above the panel headline. */
  badge?: string;
  children: ReactNode;
  /** Footer links rendered under the card. */
  footer?: ReactNode;
}

const DEFAULT_HIGHLIGHTS: Array<{ icon: IconName; text: string }> = [
  { icon: 'video', text: 'Every lesson, live and recorded' },
  { icon: 'award', text: 'Verified certificates on completion' },
  { icon: 'lock-open', text: 'Lifetime access to your courses' },
];

/**
 * Shared authentication layout: a bold gradient brand showcase on one side,
 * a plain HTML form on the other. The showcase is plain CSS/HTML — no
 * WebGL, no continuous motion — so it paints instantly and never competes
 * with the form for attention.
 */
export function AuthShell({
  title,
  subtitle,
  highlights = DEFAULT_HIGHLIGHTS,
  badge,
  children,
  footer,
}: AuthShellProps) {
  return (
    <div className="relative isolate overflow-hidden bg-hero-light">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage: 'radial-gradient(rgb(15 23 42 / 8%) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
          maskImage: 'radial-gradient(ellipse 70% 60% at 50% 0%, black 0%, transparent 75%)',
        }}
      />
      <div className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-brand-200/10 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-violet-200/5 blur-3xl" />
      <div className="pointer-events-none absolute left-1/3 top-1/2 h-72 w-72 -translate-y-1/2 rounded-full bg-cyan-200/8 blur-3xl" />

      <div className="container-page grid min-h-[calc(100vh-4rem)] items-center gap-12 py-12 lg:grid-cols-2 lg:gap-16 lg:py-16">
        {/* ---------- Visual side (decorative, hidden on small screens) ---------- */}
        <div className="relative order-2 hidden lg:order-1 lg:block">
          <Reveal>
            <div
              className="relative overflow-hidden rounded-hero p-9 text-white shadow-[0_40px_90px_rgba(15,23,42,0.35)] xl:p-11"
              style={{ background: 'linear-gradient(155deg, #1d4ed8 0%, #6366f1 55%, #0891b2 100%)' }}
            >
              {/* Decorative glow + grid texture — static, no animation. */}
              <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
              <div className="pointer-events-none absolute -left-14 bottom-0 h-56 w-56 rounded-full bg-cyan-300/15 blur-3xl" />
              <div
                className="pointer-events-none absolute inset-0 opacity-[0.07]"
                style={{
                  backgroundImage:
                    'linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)',
                  backgroundSize: '34px 34px',
                }}
              />

              <div className="relative">
                <span className="eyebrow border-white/25 bg-white/10 text-white backdrop-blur">
                  <Icon name="sparkles" size={13} />
                  Premium learning platform
                </span>

                <h2 className="mt-5 text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-4xl">
                  Learn without limits.
                  <span className="mt-1 block text-cyan-200">Build what&apos;s next.</span>
                </h2>

                <p className="mt-4 max-w-sm text-sm leading-6 text-white/75">
                  Expert-led courses, live mentorship and verified certificates — everything you
                  need to turn ambition into in-demand skills.
                </p>

                {/* Stat strip — real, static numbers, no count-up. */}
                <div className="mt-9 grid grid-cols-3 gap-3 border-t border-white/15 pt-6">
                  {SHOWCASE_STATS.map((stat) => (
                    <div key={stat.label}>
                      <p className="text-xl font-bold tracking-tight sm:text-2xl">{stat.value}</p>
                      <p className="mt-0.5 text-xs leading-4 text-white/60">{stat.label}</p>
                    </div>
                  ))}
                </div>

                {/* Highlights as a frosted checklist. */}
                <div className="mt-7 space-y-2.5">
                  {highlights.map((highlight) => (
                    <div
                      key={highlight.text}
                      className="flex items-center gap-3 rounded-panel bg-white/10 px-3.5 py-2.5 text-sm text-white/90 backdrop-blur"
                    >
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/15 text-cyan-200">
                        <Icon name={highlight.icon} size={14} />
                      </span>
                      {highlight.text}
                    </div>
                  ))}
                </div>
              </div>

              {/* Floating course-progress mockup — a static tilt, no motion. */}
              <div className="pointer-events-none absolute -bottom-7 -right-6 hidden w-56 rotate-[5deg] rounded-panel border border-white/20 bg-white/95 p-4 text-slate-900 shadow-depth xl:block">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-9 w-9 shrink-0 rounded-card"
                    style={{ background: 'var(--gradient-brand)' }}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold">Advanced React</p>
                    <p className="text-[11px] text-slate-500">Module 6 of 8</p>
                  </div>
                </div>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full w-4/5 rounded-full" style={{ background: 'var(--gradient-brand)' }} />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-[10px] font-semibold text-slate-500">
                  <span>Progress</span>
                  <span>82%</span>
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        {/* ---------- Form side ---------- */}
        <div className="order-1 mx-auto w-full max-w-md lg:order-2">
          <Link to="/" className="mb-7 inline-flex items-center gap-2.5">
            <BrandMark className="h-14 w-14 rounded-card text-sm" />
            <span className="text-base font-bold tracking-tight text-slate-900">
              Tech Tycoon <span className="text-gradient-brand">Academy</span>
            </span>
          </Link>

          <Reveal>
            <div className="card-glass relative overflow-hidden p-7 sm:p-8">
              <div
                className="absolute inset-x-0 top-0 h-1"
                style={{ background: 'var(--gradient-brand)' }}
                aria-hidden="true"
              />
              <div className="pointer-events-none absolute -right-14 -top-14 h-36 w-36 rounded-full bg-brand-200/20 blur-3xl" />

              <div className="relative">
                {badge && (
                  <span className="eyebrow mb-4">
                    <Icon name="sparkles" size={13} />
                    {badge}
                  </span>
                )}
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.75rem]">
                  {title}
                </h1>
                <p className="mt-2 text-sm leading-6 text-slate-500">{subtitle}</p>

                <div className="mt-7">{children}</div>
              </div>
            </div>
          </Reveal>

          {footer && <div className="mt-6 text-center text-sm text-slate-500">{footer}</div>}
        </div>
      </div>
    </div>
  );
}
