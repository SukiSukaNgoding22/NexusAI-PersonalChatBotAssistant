import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: "",
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Terjadi kesalahan yang tidak terduga.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[Nexus ErrorBoundary]", error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: "" });
  };

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-[#06060b] px-4 text-slate-100">
        <div className="w-full max-w-md rounded-3xl border border-white/10 bg-[#121024]/90 p-7 text-center shadow-[0_24px_80px_rgba(0,0,0,0.65)] backdrop-blur-xl">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-6 w-6"
              aria-hidden="true"
            >
              <path d="M12 9v4" />
              <path d="M12 17h.01" />
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
            </svg>
          </div>

          <h1 className="text-lg font-semibold tracking-tight text-white">
            Terjadi Kesalahan Tampilan
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300/80">
            Nexus mengalami error saat merender komponen. Data percakapan lokal tetap aman.
          </p>

          {this.state.message && (
            <pre className="mt-4 max-h-28 overflow-auto rounded-xl border border-white/10 bg-black/40 p-3 text-left font-mono text-xs text-rose-300/90">
              {this.state.message}
            </pre>
          )}

          <div className="mt-6 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={this.handleReset}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10"
            >
              Coba Lagi
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-2 text-xs font-medium text-white shadow-lg shadow-violet-600/25 transition hover:brightness-110"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      </div>
    );
  }
}
