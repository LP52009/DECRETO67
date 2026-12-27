import { Component, useEffect, useMemo, useState, type ErrorInfo, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AuthView } from './components/AuthView';
import { Dashboard } from './components/Dashboard';
import { SharedReportView } from './components/SharedReportView';
import { auth, formatFirebaseError } from './lib/firebaseClient';
import { isLocalModeEnabled, setLocalModeEnabled } from './lib/localStore';
import { decodeSharedReport } from './lib/shareAndExport';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: null };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: formatFirebaseError(error),
    };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('decreto67 runtime error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
          <div className="w-full max-w-lg rounded-lg border border-red-200 bg-white p-6 space-y-4">
            <h1 className="text-base font-semibold text-red-800">
              Se produjo un error en la aplicación
            </h1>
            <p className="rounded bg-red-50 p-3 font-mono text-xs text-red-900 break-words">
              {this.state.errorMessage || 'Error inesperado de renderizado.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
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

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [dismissedShared, setDismissedShared] = useState(false);
  const [localMode, setLocalMode] = useState<boolean>(isLocalModeEnabled);

  const sharedPayload = useMemo(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const raw = params.get('resumen');
      if (!raw) return null;
      return decodeSharedReport(raw);
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  if (sharedPayload && !dismissedShared) {
    return (
      <AppErrorBoundary>
        <SharedReportView
          payload={sharedPayload}
          onGoHome={() => {
            try {
              const cleanUrl = `${window.location.origin}${window.location.pathname}`;
              window.history.replaceState({}, '', cleanUrl);
            } catch {
              // ignore history error
            }
            setDismissedShared(true);
          }}
        />
      </AppErrorBoundary>
    );
  }

  if (localMode) {
    return (
      <AppErrorBoundary>
        <Dashboard
          user={null}
          isLocalMode
          onExitLocalMode={() => {
            setLocalModeEnabled(false);
            setLocalMode(false);
          }}
        />
      </AppErrorBoundary>
    );
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <p className="text-sm font-medium text-slate-500">Cargando sesión...</p>
      </div>
    );
  }

  return (
    <AppErrorBoundary>
      {!user?.uid ? (
        <AuthView
          onEnterLocalMode={() => {
            setLocalModeEnabled(true);
            setLocalMode(true);
          }}
        />
      ) : (
        <Dashboard user={user} />
      )}
    </AppErrorBoundary>
  );
}
