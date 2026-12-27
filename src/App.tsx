import { Component, useEffect, useMemo, useState, type ErrorInfo, type FormEvent, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import type { Session } from '@supabase/supabase-js';
import { AuthView } from './components/AuthView';
import { Dashboard } from './components/Dashboard';
import { SharedReportView } from './components/SharedReportView';
import { translateAuthError } from './lib/authErrors';
import { auth, formatFirebaseError } from './lib/firebaseClient';
import { isLocalModeEnabled, setLocalModeEnabled } from './lib/localStore';
import { decodeSharedReport } from './lib/shareAndExport';
import { supabase } from './lib/supabaseClient';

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

function PasswordRecoveryCard({ onDone }: { onDone: () => void }) {
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword.length < 6) {
      setError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    setSaving(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
      if (updateError) throw updateError;
      setOk(true);
      setTimeout(() => onDone(), 900);
    } catch (err) {
      setError(translateAuthError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-4">
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 space-y-4">
        <div className="space-y-1">
          <h1 className="text-lg font-semibold text-slate-900">Define tu nueva contraseña</h1>
          <p className="text-xs text-slate-500">
            Ingresa una nueva contraseña para continuar usando tu cuenta en decreto67.
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            required
            minLength={6}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Mínimo 6 caracteres"
            className="min-h-[44px] w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:border-slate-900 focus:outline-none sm:text-sm"
          />
          {error && (
            <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
              {error}
            </p>
          )}
          {ok && (
            <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
              Contraseña actualizada. Ingresando...
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {saving ? 'Guardando...' : 'Guardar nueva contraseña'}
          </button>
        </form>
      </div>
    </div>
  );
}

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firebaseReady, setFirebaseReady] = useState(false);

  const [supabaseSession, setSupabaseSession] = useState<Session | null>(null);
  const [supabaseReady, setSupabaseReady] = useState(false);
  const [isRecovery, setIsRecovery] = useState(false);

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
      setFirebaseUser(nextUser);
      setFirebaseReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth
      .getSession()
      .then((res) => {
        if (mounted) {
          setSupabaseSession(res?.data?.session ?? null);
          setSupabaseReady(true);
        }
      })
      .catch(() => {
        if (mounted) {
          setSupabaseSession(null);
          setSupabaseReady(true);
        }
      });

    const authListener = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecovery(true);
      }
      setSupabaseSession(nextSession ?? null);
    });

    return () => {
      mounted = false;
      authListener?.data?.subscription?.unsubscribe?.();
    };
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

  if (!firebaseReady || !supabaseReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <p className="text-sm font-medium text-slate-500">Cargando sesión...</p>
      </div>
    );
  }

  if (isRecovery && supabaseSession) {
    return (
      <AppErrorBoundary>
        <PasswordRecoveryCard onDone={() => setIsRecovery(false)} />
      </AppErrorBoundary>
    );
  }

  if (firebaseUser?.uid) {
    return (
      <AppErrorBoundary>
        <Dashboard user={firebaseUser} supabaseSession={null} />
      </AppErrorBoundary>
    );
  }

  if (supabaseSession?.user?.id) {
    return (
      <AppErrorBoundary>
        <Dashboard user={null} supabaseSession={supabaseSession} />
      </AppErrorBoundary>
    );
  }

  if (localMode) {
    return (
      <AppErrorBoundary>
        <Dashboard
          user={null}
          supabaseSession={null}
          isLocalMode
          onExitLocalMode={() => {
            setLocalModeEnabled(false);
            setLocalMode(false);
          }}
        />
      </AppErrorBoundary>
    );
  }

  return (
    <AppErrorBoundary>
      <AuthView
        onEnterLocalMode={() => {
          setLocalModeEnabled(true);
          setLocalMode(true);
        }}
      />
    </AppErrorBoundary>
  );
}
