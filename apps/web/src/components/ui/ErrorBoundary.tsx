import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(_error: Error, _errorInfo: ErrorInfo): void {
    // Production reporting is handled by the host error-monitoring integration.
  }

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
            An unexpected error occurred. Please reload the page and try again.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-primary mt-7 px-6 py-3"
          >
            Reload Page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
