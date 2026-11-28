import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let displayMsg = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        displayMsg = parsed.error;
      }
    } catch {
      // Plain text error
    }
    return { hasError: true, message: displayMsg };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ShelfKeep boundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#3A0C16] px-6 text-[#FAF5F0]">
          <div className="w-full max-w-md rounded-xl border border-[#E6DAD2] bg-[#FAF6F1] p-8 text-center shadow-xl">
            <AlertTriangle className="mx-auto h-8 w-8 text-[#5A1424]" aria-hidden="true" />
            <h1 className="mt-4 font-display text-2xl font-semibold text-[#26070E]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#63424A]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#5A1424] px-5 py-2.5 text-sm font-semibold text-[#FAF5F0] transition-colors hover:bg-[#420C18] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reload Vault</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
