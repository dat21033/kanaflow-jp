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
      <div className="flex min-h-dvh items-center justify-center bg-[#F8FAFC] px-4 py-10 text-[#0F172A] dark:bg-[#0F172A] dark:text-[#F8FAFC]">
        <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 text-center shadow-lg sm:p-8 dark:border-[#334155] dark:bg-[#1E293B]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-[#EF4444] dark:bg-red-500/15 dark:text-red-400">
            <AlertTriangle className="h-7 w-7" aria-hidden="true" />
          </div>

          <h1 className="mt-5 text-xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC]">
            Ứng dụng gặp sự cố ngoài ý muốn
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Dữ liệu học tập của bạn vẫn được giữ an toàn. Hãy thử tải lại ứng
            dụng hoặc quay về trang chủ để tiếp tục.
          </p>

          {this.state.errorMessage && (
            <p className="mt-4 rounded-xl border border-[#E2E8F0] bg-slate-50 px-3 py-2 text-left font-mono text-xs break-words text-slate-500 dark:border-[#334155] dark:bg-slate-800/70 dark:text-slate-400">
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
              <RotateCw className="h-4 w-4" aria-hidden="true" />
              Tải lại ứng dụng
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={this.handleGoHome}
              className="w-full sm:w-auto"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              Về trang chủ
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
