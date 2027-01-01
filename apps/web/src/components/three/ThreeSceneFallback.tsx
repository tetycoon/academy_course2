import type { PropsWithChildren } from 'react';

interface ThreeSceneFallbackProps extends PropsWithChildren {
  className?: string;
}

/**
 * Generic soft-light backdrop shared by every static 3D fallback.
 * Pure CSS — paints instantly, costs nothing, works without WebGL.
 */
export function ThreeSceneFallback({ children, className = '' }: ThreeSceneFallbackProps) {
  return (
    <div className={`relative isolate h-full w-full overflow-hidden ${className}`} aria-hidden="true">
      <div className="absolute inset-0 bg-hero-light" />
      <div className="pointer-events-none absolute -left-10 top-4 h-56 w-56 rounded-full bg-brand-300/25 blur-3xl" />
      <div className="pointer-events-none absolute -right-8 top-1/3 h-64 w-64 rounded-full bg-violet-300/20 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-1/4 h-52 w-52 rounded-full bg-cyan-300/20 blur-3xl" />
      {children}
    </div>
  );
}
