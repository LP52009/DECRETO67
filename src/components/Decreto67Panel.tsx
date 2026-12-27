import { AlertCircle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';
import { formatearNota, type ResultadoDecreto67 } from '../lib/decreto67';

interface Decreto67PanelProps {
  resultado: ResultadoDecreto67;
  contextoTitulo: string;
  contextoSubtitulo: string;
}

export function Decreto67Panel({
  resultado,
  contextoTitulo,
  contextoSubtitulo,
}: Decreto67PanelProps) {
  const isSinDatos = resultado.codigo === 'SIN_DATOS';
  const isAprobadoDirecto = resultado.codigo === 'APROBADO_DIRECTO';
  const isPromovidoArt10 =
    resultado.codigo === 'PROMOVIDO_ART10_1' || resultado.codigo === 'PROMOVIDO_ART10_2';
  const isEnRiesgo = resultado.codigo === 'EN_RIESGO_ART11';

  const statusTone = isSinDatos
    ? {
        surface: 'border-slate-200 bg-white',
        statusText: 'text-slate-700',
        Icon: Info,
      }
    : isAprobadoDirecto
      ? {
          surface: 'border-emerald-200 bg-emerald-50/40',
          statusText: 'text-emerald-800',
          Icon: CheckCircle2,
        }
      : isPromovidoArt10
        ? {
            surface: 'border-amber-200 bg-amber-50/40',
            statusText: 'text-amber-900',
            Icon: AlertCircle,
          }
        : {
            surface: 'border-red-200 bg-red-50/40',
            statusText: 'text-red-800',
            Icon: ShieldAlert,
          };

  const StatusIcon = statusTone.Icon;

  return (
    <section
      aria-label="Evaluación Decreto 67"
      className={`rounded-lg border ${statusTone.surface} transition-colors`}
    >
      <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-12 lg:items-center">
        <div className="space-y-2.5 lg:col-span-7">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className="font-medium text-slate-700">{contextoTitulo}</span>
            <span aria-hidden="true">·</span>
            <span>{contextoSubtitulo}</span>
          </div>

          <div className="flex items-start gap-2.5">
            <StatusIcon className={`mt-1 h-5 w-5 shrink-0 ${statusTone.statusText}`} />
            <h2 className={`text-xl font-bold tracking-tight ${statusTone.statusText}`}>
              {resultado.estado}
            </h2>
          </div>

          <p className="text-sm leading-relaxed text-slate-700">{resultado.explicacion}</p>
        </div>

        <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-md border border-slate-200 bg-white lg:col-span-5">
          <div className="px-4 py-3.5">
            <p className="text-xs font-medium text-slate-500">Promedio general</p>
            <p
              className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                resultado.promedioGeneral === null
                  ? 'text-slate-400'
                  : resultado.promedioGeneral >= 4.0
                    ? 'text-slate-900'
                    : 'text-red-700'
              }`}
            >
              {formatearNota(resultado.promedioGeneral)}
            </p>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
              Mín. {formatearNota(resultado.notaMinimaRequerida)}
            </p>
          </div>

          <div className="px-4 py-3.5">
            <p className="text-xs font-medium text-slate-500">Aprobadas</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
              {resultado.aprobadasCount}
              <span className="text-sm font-normal text-slate-400">
                /{resultado.asignaturasEvaluadas}
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Nota ≥ 4.0</p>
          </div>

          <div className="px-4 py-3.5">
            <p className="text-xs font-medium text-slate-500">Reprobadas</p>
            <p
              className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                resultado.reprobadasCount > 0 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {resultado.reprobadasCount}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Nota &lt; 4.0</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 divide-y divide-slate-200 border-t border-slate-200 bg-white/80 text-xs sm:grid-cols-3 sm:divide-x sm:divide-y-0 rounded-b-lg">
        <div
          className={`flex items-center justify-between gap-2 px-5 py-3 ${
            resultado.reglaAplicada === 'regla_1' ? 'bg-emerald-50/70 font-medium text-emerald-900' : 'text-slate-600'
          }`}
        >
          <span>Regla 1 · 0 reprobadas</span>
          <span className="font-mono tabular-nums">Todas ≥ 4.0</span>
        </div>

        <div
          className={`flex items-center justify-between gap-2 px-5 py-3 ${
            resultado.reglaAplicada === 'regla_2'
              ? 'bg-amber-50/70 font-medium text-amber-950'
              : isEnRiesgo && resultado.reprobadasCount === 1
                ? 'bg-red-50/60 font-medium text-red-800'
                : 'text-slate-600'
          }`}
        >
          <span>Regla 2 · 1 reprobada</span>
          <span className="font-mono tabular-nums">Prom. ≥ 4.5</span>
        </div>

        <div
          className={`flex items-center justify-between gap-2 px-5 py-3 ${
            resultado.reglaAplicada === 'regla_3'
              ? 'bg-amber-50/70 font-medium text-amber-950'
              : isEnRiesgo && resultado.reprobadasCount >= 2
                ? 'bg-red-50/60 font-medium text-red-800'
                : 'text-slate-600'
          }`}
        >
          <span>Regla 3 · 2 reprobadas</span>
          <span className="font-mono tabular-nums">Prom. ≥ 5.0</span>
        </div>
      </div>
    </section>
  );
}
