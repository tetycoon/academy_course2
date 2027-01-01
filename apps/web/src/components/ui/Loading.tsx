interface LoadingProps {
  size?: 'sm' | 'md' | 'lg';
  text?: string;
  /** Fills the available height — used for route-level suspense. */
  fullHeight?: boolean;
}

const sizeMap = {
  sm: 'h-6 w-6 border-2',
  md: 'h-10 w-10 border-[3px]',
  lg: 'h-14 w-14 border-4',
};

/**
 * Brand loading indicator: a gradient ring rather than a generic spinner,
 * so waiting still feels like part of the product.
 */
export function Loading({ size = 'md', text, fullHeight = false }: LoadingProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center py-12 ${
        fullHeight ? 'min-h-[50vh]' : ''
      }`}
      role="status"
      aria-live="polite"
    >
      <span className="relative flex items-center justify-center">
        <span
          className={`animate-spin rounded-full border-slate-200 border-t-brand-600 ${sizeMap[size]}`}
        />
        <span className="absolute h-1.5 w-1.5 rounded-full bg-gradient-brand" />
      </span>
      <p className={`mt-4 text-sm text-slate-500 ${text ? '' : 'sr-only'}`}>
        {text ?? 'Loading…'}
      </p>
    </div>
  );
}
