import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected application error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      let readableMessage = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed.error) {
          readableMessage = `${parsed.error} (${parsed.operationType || 'operation'} on ${parsed.path || 'record'})`;
        }
      } catch {
        // Plain error text
      }

      return (
        <div className="min-h-screen bg-[#0a0b0e] text-[#f4f5f7] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#12141a] border border-white/10 rounded-lg p-8">
            <p className="text-xs font-mono text-[#e11d48] mb-2 uppercase tracking-wider">
              Request Interrupted
            </p>
            <h2 className="text-2xl font-semibold text-white mb-3">
              Something went wrong with this action
            </h2>
            <p className="text-sm text-[#9ca3af] leading-relaxed mb-6 break-words">
              {readableMessage}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="px-5 py-2.5 bg-[#dc2626] text-white text-sm font-semibold rounded-md hover:bg-[#b91c1c] transition-colors"
            >
              Return to Platform
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
