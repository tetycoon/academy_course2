import { Icon } from '@/components/ui/Icon';

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

export function ErrorState({
  message = 'Something went wrong while loading this content.',
  onRetry,
}: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-16 text-center" role="alert">
      <span className="mb-5 flex h-14 w-14 items-center justify-center rounded-panel bg-red-50 text-red-500">
        <Icon name="x" size={24} />
      </span>
      <p className="max-w-md leading-7 text-slate-600">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-primary mt-6 px-6 py-3">
          Try again
        </button>
      )}
    </div>
  );
}
