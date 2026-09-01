import type { ReactNode } from 'react';
import { Reveal } from '@/components/motion/Reveal';

interface PortalPageHeaderProps {
  title: string;
  description?: string;
  /** Buttons or filters aligned to the right on wide screens. */
  action?: ReactNode;
}

/** Consistent page header for every learner-portal screen. */
export function PortalPageHeader({ title, description, action }: PortalPageHeaderProps) {
  return (
    <Reveal className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between" distance={16}>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[1.75rem]">
          {title}
        </h1>
        {description && <p className="mt-1.5 text-sm text-slate-500">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </Reveal>
  );
}
