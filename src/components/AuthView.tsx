import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { BookOpen, Share2 } from 'lucide-react';
import { auth, formatFirebaseError, googleProvider } from '../lib/firebaseClient';
import { ShareModal } from './ShareModal';

interface AuthViewProps {
  onEnterLocalMode?: () => void;
}

export function AuthView({ onEnterLocalMode }: AuthViewProps = {}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showShareApp, setShowShareApp] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(formatFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6 sm:py-4">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            decreto67
          </span>

          <button
            type="button"
            onClick={() => setShowShareApp(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Share2 className="h-3.5 w-3.5" />
            Compartir
          </button>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-8 px-4 py-8 sm:gap-12 sm:px-6 sm:py-12 lg:grid-cols-12">
        <section className="order-2 space-y-6 lg:order-1 lg:col-span-7 lg:space-y-8">
          <div className="space-y-3 sm:space-y-4">
            <p className="text-xs font-medium text-slate-500">
              Colegios (Decreto 67) · Universidades (créditos SCT / PPA)
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-4xl text-balance">
              Cálculo escolar oficial y promedio universitario en un solo lugar
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Organiza tus colegios o universidades, semestres, asignaturas o ramos con notas
              ponderadas o de igual peso, redondeo chileno a un decimal, exportación y código QR
              para compartir desde el celular.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white">
            <div className="border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-3.5">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-slate-700" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Criterios de evaluación (Chile)
                </h2>
              </div>
            </div>
            <div className="divide-y divide-slate-200 text-xs sm:text-sm">
              <div className="grid grid-cols-12 gap-2 px-4 py-3 sm:gap-4 sm:px-5">
                <span className="col-span-4 font-medium text-slate-900">Escolar · Regla 1</span>
                <span className="col-span-5 text-slate-600">Todas las asignaturas ≥ 4.0</span>
                <span className="col-span-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                  Prom. ≥ 4.0
                </span>
              </div>
              <div className="grid grid-cols-12 gap-2 px-4 py-3 sm:gap-4 sm:px-5">
                <span className="col-span-4 font-medium text-slate-900">Escolar · 1 roja</span>
                <span className="col-span-5 text-slate-600">1 asignatura &lt; 4.0 (Art. 10)</span>
                <span className="col-span-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                  Prom. ≥ 4.5
                </span>
              </div>
              <div className="grid grid-cols-12 gap-2 px-4 py-3 sm:gap-4 sm:px-5">
                <span className="col-span-4 font-medium text-slate-900">Escolar · 2 rojas</span>
                <span className="col-span-5 text-slate-600">2 asignaturas &lt; 4.0 (Art. 10)</span>
                <span className="col-span-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                  Prom. ≥ 5.0
                </span>
              </div>
              <div className="grid grid-cols-12 gap-2 px-4 py-3 sm:gap-4 sm:px-5 bg-slate-50/70">
                <span className="col-span-4 font-medium text-slate-900">Universitario</span>
                <span className="col-span-8 text-slate-600">
                  PPA ponderado por créditos SCT, ramos independientes (≥ 4.0) y cálculo de nota
                  necesaria.
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="order-1 lg:order-2 lg:col-span-5">
          <div className="rounded-lg border border-slate-200 bg-white p-5 sm:p-8 space-y-5">
            <div className="space-y-1.5">
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                Ingresa a decreto67
              </h2>
              <p className="text-sm text-slate-600">
                Inicia sesión con tu cuenta de Google para guardar tus colegios, semestres y notas
                en la nube y verlas desde cualquier celular o computador.
              </p>
            </div>

            {error && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-red-800 break-words">
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.9 3.4 14.7 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                />
              </svg>
              {loading ? 'Abriendo Google...' : 'Continuar con Google'}
            </button>

            <p className="text-center text-xs text-slate-500">
              Sin contraseñas nuevas ni correos de confirmación.
            </p>

            {onEnterLocalMode && (
              <div className="border-t border-slate-200 pt-4 space-y-2">
                <button
                  type="button"
                  onClick={onEnterLocalMode}
                  className="flex min-h-[42px] w-full items-center justify-center rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50"
                >
                  Entrar sin cuenta (solo en este navegador)
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      <ShareModal isOpen={showShareApp} onClose={() => setShowShareApp(false)} payload={null} />
    </div>
  );
}
