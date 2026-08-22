import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Scene3D } from '@/components/three/Scene3D';
import { LoginStaticVisual } from '@/components/three/StaticVisuals';
import { LazyLoginScene } from '@/scenes/lazy-scenes';
import { Reveal } from '@/components/motion/Reveal';
import { Icon, type IconName } from '@/components/ui/Icon';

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
 * Shared authentication layout: a calm 3D education visual on one side,
 * a plain HTML form on the other. The form is never inside the canvas and
 * never waits on it.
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
      <div className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-brand-200/25 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-violet-200/20 blur-3xl" />

      <div className="container-page grid min-h-[calc(100vh-4rem)] items-center gap-12 py-12 lg:grid-cols-2 lg:gap-16 lg:py-16">
        {/* ---------- Visual side (decorative, hidden on small screens) ---------- */}
        <div className="relative order-2 hidden lg:order-1 lg:block">
          <Scene3D
            className="mx-auto aspect-square w-full max-w-lg rounded-hero"
            fallback={<LoginStaticVisual />}
          >
            <LazyLoginScene />
          </Scene3D>

          <Reveal className="mt-8 space-y-3" delay={0.15}>
            {highlights.map((highlight) => (
              <div key={highlight.text} className="flex items-center gap-3 text-sm text-slate-600">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-soft bg-white text-brand-600 shadow-soft">
                  <Icon name={highlight.icon} size={16} />
                </span>
                {highlight.text}
              </div>
            ))}
          </Reveal>
        </div>

        {/* ---------- Form side ---------- */}
        <div className="order-1 mx-auto w-full max-w-md lg:order-2">
          <Reveal>
            <div className="card-glass relative overflow-hidden p-7 sm:p-8">
              <div className="pointer-events-none absolute -right-14 -top-14 h-36 w-36 rounded-full bg-brand-200/35 blur-3xl" />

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

          <p className="mt-8 text-center text-xs text-slate-400">
            <Link to="/" className="transition-colors hover:text-brand-600">
              ← Back to Antony Courses
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
