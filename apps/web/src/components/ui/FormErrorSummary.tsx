import { useEffect, useRef } from 'react';
import { Icon } from '@/components/ui/Icon';
import { getApiErrors } from '@/lib/api-error';

export interface FormErrorSummaryProps {
  /** Error object, string, or array of strings from API or validation */
  error?: unknown;
  /** Optional title heading for the error alert */
  title?: string;
  /** Optional callback when dismissed */
  onDismiss?: () => void;
  /** Custom CSS classes */
  className?: string;
  /** Whether to auto-scroll into view and focus when an error appears. Defaults to true. */
  autoFocus?: boolean;
}

export function FormErrorSummary({
  error,
  title,
  onDismiss,
  className = '',
  autoFocus = true,
}: FormErrorSummaryProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const errors = getApiErrors(error);

  useEffect(() => {
    if (autoFocus && errors.length > 0 && containerRef.current) {
      containerRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      containerRef.current.focus();
    }
  }, [error, autoFocus, errors.length]);

  if (errors.length === 0) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      role="alert"
      aria-live="assertive"
      tabIndex={-1}
      className={`relative rounded-panel border border-red-200 bg-red-50/95 p-4 text-red-900 shadow-sm focus:outline-none focus:ring-2 focus:ring-red-400 focus:ring-offset-1 ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 shrink-0 text-red-600">
          <Icon name="x" size={18} />
        </div>
        <div className="min-w-0 flex-1">
          {title && (
            <h4 className="mb-1 text-sm font-semibold text-red-950">{title}</h4>
          )}
          {errors.length === 1 ? (
            <p className="text-sm font-medium text-red-900 leading-relaxed">
              {errors[0]}
            </p>
          ) : (
            <ul className="list-inside list-disc space-y-1 text-sm font-medium text-red-900 leading-relaxed">
              {errors.map((msg, idx) => (
                <li key={idx} className="break-words">
                  {msg}
                </li>
              ))}
            </ul>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss error"
            className="shrink-0 rounded-soft p-1 text-red-500 transition-colors hover:bg-red-100 hover:text-red-700"
          >
            <Icon name="x" size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
