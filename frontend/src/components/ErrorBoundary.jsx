import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error) {
    console.error('FinSight UI ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] dark:bg-[#0A0A0B] p-6">
          <div className="surface-card max-w-sm w-full p-7 text-center space-y-4">
            <AlertCircle size={24} className="mx-auto text-rose-500" />
            <div className="space-y-1">
              <h2 className="text-[16px] font-semibold text-zinc-900 dark:text-white">Something went wrong</h2>
              <p className="text-[12px] text-zinc-500 dark:text-zinc-400">{this.state.message}</p>
            </div>
            <button onClick={() => window.location.reload()} className="btn-primary w-full">
              <RefreshCw size={14} />
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
