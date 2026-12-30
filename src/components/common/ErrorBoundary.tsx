import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RotateCw } from 'lucide-react';
import { Button } from '../ui/Button';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || '',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('[KanaFlow ErrorBoundary]', error, errorInfo);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleGoHome = (): void => {
    window.location.assign('/');
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] px-4 py-10 text-[var(--ink-primary)]">
        <div className="surface-card w-full max-w-md rounded-2xl p-6 text-center sm:p-8">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[12px] bg-[var(--danger-tint)] text-[var(--danger)]">
            <AlertTriangle className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </div>

          <h1 className="font-display mt-5 text-xl font-semibold text-[var(--ink-primary)]">
            Ứng dụng gặp sự cố ngoài ý muốn
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
            Dữ liệu học tập của bạn vẫn được giữ an toàn. Hãy thử tải lại ứng
            dụng hoặc quay về trang chủ để tiếp tục.
          </p>

          {this.state.errorMessage && (
            <p className="mt-4 rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-left font-mono text-xs break-words text-[var(--ink-secondary)]">
              {this.state.errorMessage}
            </p>
          )}

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Button
              variant="primary"
              size="md"
              onClick={this.handleReload}
              className="w-full sm:w-auto"
            >
              <RotateCw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Tải lại ứng dụng
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={this.handleGoHome}
              className="w-full sm:w-auto"
            >
              <Home className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Về trang chủ
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
