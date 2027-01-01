import type { ReactNode } from 'react';
import { Reveal } from '@/components/motion/Reveal';

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  /** Rendered on the right of the heading row (e.g. a "View all" link). */
  action?: ReactNode;
  className?: string;
  id?: string;
}

/**
 * One heading treatment for every section on the site — eyebrow, title,
 * subtitle, optional trailing action. Keeps rhythm identical from Home
 * through the portal so the pages read as one product.
 */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'center',
  action,
  className = '',
  id,
}: SectionHeadingProps) {
  const centered = align === 'center';

  return (
    <Reveal
      className={`${
        centered ? 'text-center' : 'flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between'
      } ${className}`}
    >
      <div className={centered ? 'mx-auto max-w-2xl' : 'max-w-2xl'}>
        {eyebrow && (
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-brand-600">
            {eyebrow}
          </p>
        )}
        <h2 id={id} className="section-title">
          {title}
        </h2>
        {subtitle && <p className="section-subtitle">{subtitle}</p>}
      </div>
      {action && <div className={centered ? 'mt-6' : 'shrink-0'}>{action}</div>}
    </Reveal>
  );
}
