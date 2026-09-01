interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = 'h-14 w-14 rounded-card text-sm' }: BrandMarkProps) {
  return (
    <img
      src="/logo.png"
      alt="Tech Tycoon Academy"
      className={`shrink-0 object-contain ${className}`}
    />
  );
}
