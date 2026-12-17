import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-dvh w-full bg-[#FAF9F6] flex items-center justify-center p-6 text-center"
        >
          <div className="max-w-xs w-full bg-white rounded-2xl border border-[#141917]/10 p-6 shadow-sm">
            <h2 className="text-[16px] font-bold text-[#141917]">
              خطای غیرمنتظره‌ای رخ داد
            </h2>
            <p className="mt-2 text-[12.5px] text-[#5F6662] leading-relaxed">
              لطفاً صفحه را مجدداً بارگذاری کنید؛ اطلاعات واردشده شما محفوظ است.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 min-h-[44px] w-full rounded-xl bg-[#0E6B52] text-white text-[13px] font-semibold cursor-pointer"
            >
              بارگذاری مجدد برنامه
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
