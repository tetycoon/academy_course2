interface SkeletonProps {
  className?: string;
  variant?: 'text' | 'circular' | 'rectangular';
  width?: string | number;
  height?: string | number;
}

const variantClasses = {
  text: 'rounded-full',
  circular: 'rounded-full',
  rectangular: 'rounded-card',
};

/** Shimmering placeholder tuned to the light theme's surface colours. */
export function Skeleton({ className = '', variant = 'text', width, height }: SkeletonProps) {
  return (
    <div
      className={`relative overflow-hidden bg-slate-100 ${variantClasses[variant]} ${className}`}
      style={{ width, height }}
      aria-hidden="true"
    >
      <span className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white/70 to-transparent" />
    </div>
  );
}
