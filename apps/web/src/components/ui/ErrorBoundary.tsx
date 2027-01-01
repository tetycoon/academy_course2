import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { logClientError } from '@/lib/error-logger';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  correlationId: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, correlationId: null };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    const report = logClientError(error, { componentStack: errorInfo.componentStack });
    this.setState({ correlationId: report.correlationId });
  }

  private handleRetry = (): void => {
    this.props.onReset?.();
    this.setState({ hasError: false, error: null, correlationId: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div
          role="alert"
          className="flex min-h-[26rem] flex-col items-center justify-center bg-white p-8 text-center"
        >
          <span className="flex h-14 w-14 items-center justify-center rounded-panel bg-red-50 text-2xl text-red-500">
            !
          </span>
          <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-900">
            Something went wrong
          </h2>
          <p className="mt-2 max-w-md leading-7 text-slate-500">
            An unexpected error occurred. Please try again or reload the page.
          </p>
          {this.state.correlationId && (
            <p className="mt-2 text-xs text-slate-400">
              Reference ID: {this.state.correlationId}
            </p>
          )}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleRetry}
              className="btn-primary px-6 py-3"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-secondary px-6 py-3"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
