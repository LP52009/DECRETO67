import { useState, type FormEvent } from 'react';
import { signInWithPopup } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Lock,
  Mail,
  RefreshCw,
  Share2,
  User as UserIcon,
} from 'lucide-react';
import { isValidEmail, normalizeEmail, translateAuthError } from '../lib/authErrors';
import { auth, formatFirebaseError, googleProvider } from '../lib/firebaseClient';
import { supabase } from '../lib/supabaseClient';
import { PWAInstallButton } from './PWAInstallButton';
import { ShareModal } from './ShareModal';

type AuthMode = 'login' | 'register' | 'forgot';

const LAST_EMAIL_KEY = 'promedia67_last_email';

function readLastEmail(): string {
  try {
    return localStorage.getItem(LAST_EMAIL_KEY) || '';
  } catch {
    return '';
  }
}

interface AuthViewProps {
  onEnterLocalMode?: () => void;
}

export function AuthView({ onEnterLocalMode }: AuthViewProps = {}) {
  const [googleLoading, setGoogleLoading] = useState(false);
  const [mode, setMode] = useState<AuthMode>('login');
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [email, setEmail] = useState(readLastEmail);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showResend, setShowResend] = useState(false);
  const [showShareApp, setShowShareApp] = useState(false);

  const persistEmail = (cleanEmail: string) => {
    try {
      localStorage.setItem(LAST_EMAIL_KEY, cleanEmail);
    } catch {
      // ignore storage errors
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setNotice(null);
    setShowResend(false);
    setGoogleLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setError(formatFirebaseError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleResendConfirmation = async () => {
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      setError('Ingresa un correo electrónico válido para reenviar la confirmación.');
      return;
    }

    setResending(true);
    setError(null);
    setNotice(null);
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: cleanEmail,
        options: {
          emailRedirectTo: window.location.origin,
        },
      });
      if (resendError) throw resendError;
      persistEmail(cleanEmail);
      setNotice(
        `Reenviamos el correo de confirmación a ${cleanEmail}. Revisa también tu carpeta de spam o correo no deseado.`
      );
      setShowResend(false);
    } catch (err) {
      const translated = translateAuthError(err);
      setError(translated.message);
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setShowResend(false);

    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      setError('Ingresa un correo electrónico válido (ej. nombre@correo.cl).');
      return;
    }

    if (mode === 'forgot') {
      setLoading(true);
      try {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: window.location.origin,
        });
        if (resetError) throw resetError;
        persistEmail(cleanEmail);
        setNotice(
          `Si ${cleanEmail} está registrado, te enviamos un enlace para restablecer tu contraseña. Revisa tu bandeja de entrada o spam.`
        );
      } catch (err) {
        const translated = translateAuthError(err);
        setError(translated.message);
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInError) throw signInError;
        persistEmail(cleanEmail);
      } else {
        const cleanName = nombreCompleto.trim() || cleanEmail.split('@')[0];
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              nombre_completo: cleanName,
            },
          },
        });
        if (signUpError) throw signUpError;
        persistEmail(cleanEmail);

        if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          setError(
            'Este correo electrónico ya está registrado. Intenta iniciar sesión o recuperar tu contraseña.'
          );
          return;
        }

        if (data?.session && data?.user) {
          const { error: profileError } = await supabase.from('profiles').upsert(
            {
              id: data.user.id,
              nombre_completo: cleanName,
              email: cleanEmail,
            },
            { onConflict: 'id' }
          );
          if (profileError) {
            setError(translateAuthError(profileError).message);
          }
        } else if (data?.user && !data?.session) {
          setNotice(
            `Cuenta creada para ${cleanEmail}. Revisa tu correo (y carpeta de spam) para confirmar tu cuenta antes de iniciar sesión.`
          );
          setShowResend(true);
        }
      }
    } catch (err) {
      const translated = translateAuthError(err);
      setError(translated.message);
      if (translated.needsConfirmation) {
        setShowResend(true);
      }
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

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setShowShareApp(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Share2 className="h-3.5 w-3.5" />
              Compartir
            </button>
          </div>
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
            {/* Opción 1: Google (Firebase) */}
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleLoading || loading}
                className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.9 3.4 14.7 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                  />
                </svg>
                {googleLoading ? 'Abriendo Google...' : 'Continuar con Google'}
              </button>
              <p className="text-center text-[11px] text-slate-500">
                Recomendado · Sin correos de confirmación ni límites de envío
              </p>
            </div>

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-slate-200" />
              <span className="mx-3 shrink-0 text-[11px] font-medium text-slate-400">
                o con tu cuenta Supabase
              </span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            {/* Opción 2: Supabase correo y contraseña */}
            {mode !== 'forgot' ? (
              <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setNotice(null);
                    setShowResend(false);
                  }}
                  className={`min-h-[38px] flex-1 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Iniciar sesión
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                    setNotice(null);
                    setShowResend(false);
                  }}
                  className={`min-h-[38px] flex-1 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    mode === 'register'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Crear cuenta
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setNotice(null);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Volver a iniciar sesión
                </button>
                <h2 className="text-base font-semibold text-slate-900">Recuperar contraseña</h2>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-fullname"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    Nombre completo
                  </label>
                  <div className="relative">
                    <UserIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="auth-fullname"
                      type="text"
                      autoComplete="name"
                      value={nombreCompleto}
                      onChange={(e) => setNombreCompleto(e.target.value)}
                      placeholder="Sofía González"
                      className="min-h-[42px] w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none sm:text-sm"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-slate-700">
                  Correo electrónico
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="auth-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="estudiante@correo.cl"
                    className="min-h-[42px] w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              {mode !== 'forgot' && (
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Contraseña
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setError(null);
                          setNotice(null);
                          setShowResend(false);
                        }}
                        className="text-[11px] font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2"
                      >
                        ¿Olvidaste tu contraseña?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="auth-password"
                      type="password"
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      className="min-h-[42px] w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none sm:text-sm"
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-red-800 break-words">
                  {error}
                </div>
              )}

              {notice && (
                <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs leading-relaxed font-medium text-emerald-800 break-words">
                  {notice}
                </div>
              )}

              {showResend && (
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={resending}
                  className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`} />
                  {resending ? 'Reenviando...' : 'Reenviar correo de confirmación'}
                </button>
              )}

              <button
                type="submit"
                disabled={loading || googleLoading}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md border border-slate-900 bg-white px-4 py-2 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? 'Procesando...'
                  : mode === 'login'
                    ? 'Ingresar con Supabase'
                    : mode === 'register'
                      ? 'Crear cuenta Supabase'
                      : 'Enviar enlace de recuperación'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            {onEnterLocalMode && (
              <div className="border-t border-slate-200 pt-3.5">
                <button
                  type="button"
                  onClick={onEnterLocalMode}
                  className="flex min-h-[40px] w-full items-center justify-center rounded-md border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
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
