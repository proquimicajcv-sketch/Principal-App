import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || 'Ocurrió un error inesperado.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed.error) {
        readable = `Error de permisos o sincronización (${parsed.operationType ?? 'operación'} en ${parsed.path ?? 'base de datos'}): ${parsed.error}`;
      }
    } catch {
      // Keep raw message
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-surface text-on-surface flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-[28px] bg-surface-container-high border border-outline-variant p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center gap-2.5 text-soft-lilac">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                error
              </span>
              <h1 className="font-headline text-[18px] font-medium text-on-surface">
                Se detuvo la sincronización
              </h1>
            </div>
            <p className="font-body text-[13px] leading-[20px] text-soft-lilac break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="self-end px-5 py-2 rounded-full bg-primary-soft text-on-primary-soft font-label text-[13px] font-medium hover:bg-sage-green transition-colors"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
