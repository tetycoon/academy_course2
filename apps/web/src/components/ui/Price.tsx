interface PriceProps {
  value: number | string;
  isFree?: boolean;
  freeLabel?: string;
  className?: string;
}

export function Price({
  value,
  isFree = false,
  freeLabel = 'Free',
  className = '',
}: PriceProps) {
  if (isFree) {
    return (
      <span className={`font-semibold text-emerald-600 ${className}`}>
        {freeLabel}
      </span>
    );
  }

  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value));

  return (
    <span className={`font-semibold text-slate-900 ${className}`}>
      {formatted}
    </span>
  );
}
