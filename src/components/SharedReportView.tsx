import { ArrowLeft, Download, Share2 } from 'lucide-react';
import type { SharedReportPayload } from '../types/academic';
import { formatearNota } from '../lib/decreto67';
import { DownloadMenu } from './DownloadMenu';
import { useState } from 'react';
import { ShareModal } from './ShareModal';

interface SharedReportViewProps {
  payload: SharedReportPayload;
  onGoHome: () => void;
}

export function SharedReportView({ payload, onGoHome }: SharedReportViewProps) {
  const [showShare, setShowShare] = useState(false);
  const isUni = payload.modo === 'universitario';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="border-b border-slate-200 bg-white no-print">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            decreto67
          </span>

          <div className="flex items-center gap-2">
            <DownloadMenu payload={payload} />
            <button
              type="button"
              onClick={() => setShowShare(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Compartir</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Ir a decreto67
          </button>
          <span className="text-xs text-slate-500">
            Vista compartida de solo lectura ·{' '}
            {new Date(payload.generadoEn).toLocaleDateString('es-CL')}
          </span>
        </div>

        <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500">
                {isUni ? 'Resumen Universitario · SCT' : 'Resumen Escolar · Decreto 67'}
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {payload.institucion}
              </h1>
              <p className="text-sm text-slate-600">
                {[payload.subInstitucion, payload.periodo].filter(Boolean).join(' · ')}
              </p>
              <p
                className={`text-sm font-semibold ${
                  payload.reprobadas === 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {payload.estado}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 px-6 py-4 text-center sm:text-right">
              <p className="text-xs font-medium text-slate-500">
                {isUni ? 'PPA ponderado' : 'Promedio general'}
              </p>
              <p className="mt-1 font-mono text-4xl font-bold tabular-nums text-slate-900">
                {formatearNota(payload.promedioGeneral)}
              </p>
              <p className="mt-1 font-mono text-[11px] tabular-nums text-slate-500">
                {payload.aprobadas}/{payload.evaluadas} aprobadas
                {isUni && payload.creditosCursados
                  ? ` · ${payload.creditosAprobados ?? 0}/${payload.creditosCursados} SCT`
                  : ''}
              </p>
            </div>
          </div>

          <p className="mt-4 border-t border-slate-200 pt-4 text-sm text-slate-700">
            {payload.explicacion}
          </p>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">
              {isUni ? 'Detalle de ramos' : 'Detalle de asignaturas'}
            </h2>
          </div>

          {payload.asignaturas.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-slate-500">
              Sin calificaciones registradas en este resumen.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {payload.asignaturas.map((asig, idx) => (
                <div key={`${asig.n}-${idx}`} className="px-5 py-4 space-y-2">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{asig.n}</p>
                      <p className="text-xs text-slate-500">
                        {asig.ep ? 'Ponderada' : 'Igual peso'}
                        {isUni && asig.cr ? ` · ${asig.cr} SCT` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p
                        className={`font-mono text-xl font-bold tabular-nums ${
                          asig.p === null
                            ? 'text-slate-400'
                            : asig.ap
                              ? 'text-slate-900'
                              : 'text-red-700'
                        }`}
                      >
                        {formatearNota(asig.p)}
                      </p>
                      <p
                        className={`text-xs font-medium ${
                          asig.ap === null
                            ? 'text-slate-400'
                            : asig.ap
                              ? 'text-emerald-700'
                              : 'text-red-700'
                        }`}
                      >
                        {asig.ap === null ? 'Sin notas' : asig.ap ? 'Aprobada' : 'Reprobada'}
                      </p>
                    </div>
                  </div>

                  {asig.ns && asig.ns.length > 0 && (
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600">
                      {asig.ns.map((nota, nIdx) => (
                        <span key={`${nIdx}-${nota.t}`} className="font-mono tabular-nums">
                          <span className="font-sans text-slate-500">{nota.t}:</span>{' '}
                          <strong className={nota.v < 4 ? 'text-red-700' : 'text-slate-800'}>
                            {Number(nota.v).toFixed(1)}
                          </strong>
                          {asig.ep ? ` (${nota.p}%)` : ''}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="flex justify-center no-print">
          <button
            type="button"
            onClick={() => setShowShare(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Compartir QR o crear mi propia cuenta
          </button>
        </div>
      </main>

      <ShareModal isOpen={showShare} onClose={() => setShowShare(false)} payload={payload} />
    </div>
  );
}
