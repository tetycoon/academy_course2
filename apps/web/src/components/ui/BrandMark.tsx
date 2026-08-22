interface BrandMarkProps {
  className?: string;
}

/**
 * The Antony monogram. A gradient tile with a soft inner highlight so it reads
 * as a small physical object rather than a flat square.
 */
export function BrandMark({ className = 'h-9 w-9 rounded-card text-sm' }: BrandMarkProps) {
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-gradient-brand font-extrabold text-white shadow-[0_6px_16px_rgba(37,99,235,0.32)] ${className}`}
      aria-hidden="true"
    >
      <span className="pointer-events-none absolute inset-x-0 -top-1/2 h-full bg-white/25 blur-[6px]" />
      <span className="relative">A</span>
    </span>
  );
}
