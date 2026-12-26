import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorText: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, errorText: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorText: error.message || 'حدث خطأ غير متوقع.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg)] text-[var(--ink)]"
        >
          <div className="max-w-md w-full rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-center shadow-lg">
            <h1 className="text-xl font-extrabold mb-2">حدث خطأ أثناء تحميل الصفحة</h1>
            <p className="text-sm text-[var(--muted)] mb-5">
              يرجى إعادة تحميل الصفحة للمحاولة من جديد. إذا تكررت المشكلة، تأكد من اتصالك بالإنترنت.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[var(--teal)] text-white text-sm font-bold hover:bg-[var(--teal-hover)] transition"
            >
              إعادة تحميل الصفحة
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
