import { useState } from 'react';
import { Download, Monitor, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-slate-900 bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 transition-colors"
      >
        <Download className="h-3.5 w-3.5" />
        <span className={compact ? 'hidden sm:inline' : ''}>Instalar app</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-5 shadow-xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="pwa-install-title" className="text-base font-semibold text-slate-900">
                  Instalar decreto67
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Úsala como aplicación en tu celular o computador.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Cerrar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-3 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  <Smartphone className="h-4 w-4 text-slate-700" />
                  <span>iPhone o iPad (Safari)</span>
                </div>
                <ol className="list-decimal space-y-1.5 pl-4">
                  <li>
                    Toca el botón <strong className="inline-flex items-center gap-1">Compartir <Share className="h-3 w-3" /></strong> en la barra de Safari.
                  </li>
                  <li>
                    Baja y elige <strong>Agregar a pantalla de inicio</strong>.
                  </li>
                  <li>
                    Toca <strong>Agregar</strong> en la esquina superior derecha.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-slate-700">
                <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    <Smartphone className="h-4 w-4 text-slate-700" />
                    <span>Android (Chrome)</span>
                  </div>
                  <ol className="list-decimal space-y-1 pl-4">
                    <li>Toca el menú <strong>⋮</strong> en la esquina superior derecha.</li>
                    <li>Elige <strong>Instalar aplicación</strong> o <strong>Agregar a pantalla principal</strong>.</li>
                  </ol>
                </div>

                <div className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    <Monitor className="h-4 w-4 text-slate-700" />
                    <span>Computador (Chrome o Edge)</span>
                  </div>
                  <ol className="list-decimal space-y-1 pl-4">
                    <li>En la barra de direcciones, haz clic en el ícono de <strong>Instalar</strong>.</li>
                    <li>O abre el menú <strong>⋮</strong> y selecciona <strong>Instalar decreto67</strong>.</li>
                  </ol>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="min-h-[40px] w-full rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
}
