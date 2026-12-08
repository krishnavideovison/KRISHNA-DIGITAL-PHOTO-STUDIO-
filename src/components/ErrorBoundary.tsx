import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Unexpected error occurred',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendlyHint = 'એપ્લિકેશનમાં ટેકનિકલ ખામી આવી છે. કૃપા કરીને પેજ રિફ્રેશ કરો.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error?.includes('permission') || parsed?.error?.includes('PERMISSION_DENIED')) {
          friendlyHint =
            'Firestore પરમિશન મર્યાદા: તમારું Gmail એકાઉન્ટ અધિકૃત ન હોય અથવા નિયમો લાગુ હોય તો એડમિનનો સંપર્ક કરો.';
        }
      } catch {
        // Non-JSON error message
      }

      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-sm text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">KDS INVOICE — ક્ષતિ આવી</h2>
            <p className="text-sm text-slate-600 leading-relaxed">{friendlyHint}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 bg-indigo-950 hover:bg-indigo-900 text-white font-semibold text-sm px-5 py-2.5 rounded-xl transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              ફરી પ્રયાસ કરો (Reload)
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
