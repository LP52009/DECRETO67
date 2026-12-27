import { AlertCircle, CheckCircle2, GraduationCap, Info } from 'lucide-react';
import { formatearNota, type ResultadoUniversitario } from '../lib/decreto67';

interface UniversitySummaryPanelProps {
  resultado: ResultadoUniversitario;
  contextoTitulo: string;
  contextoSubtitulo: string;
}

export function UniversitySummaryPanel({
  resultado,
  contextoTitulo,
  contextoSubtitulo,
}: UniversitySummaryPanelProps) {
  const isSinDatos = resultado.codigo === 'SIN_DATOS';
  const isAprobado = resultado.codigo === 'APROBADO';

  const statusTone = isSinDatos
    ? {
        surface: 'border-slate-200 bg-white',
        statusText: 'text-slate-700',
        Icon: Info,
      }
    : isAprobado
      ? {
          surface: 'border-emerald-200 bg-emerald-50/40',
          statusText: 'text-emerald-800',
          Icon: CheckCircle2,
        }
      : {
          surface: 'border-amber-200 bg-amber-50/40',
          statusText: 'text-amber-900',
          Icon: AlertCircle,
        };

  const StatusIcon = statusTone.Icon;
  const avanceCreditos =
    resultado.creditosCursados > 0
      ? Math.round((resultado.creditosAprobados / resultado.creditosCursados) * 100)
      : 0;

  return (
    <section
      aria-label="Resumen universitario"
      className={`rounded-lg border ${statusTone.surface} transition-colors`}
    >
      <div className="grid grid-cols-1 gap-6 p-5 sm:p-6 lg:grid-cols-12 lg:items-center">
        <div className="space-y-2.5 lg:col-span-6">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 font-medium text-slate-700">
              <GraduationCap className="h-3.5 w-3.5" />
              {contextoTitulo}
            </span>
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

        <div className="grid grid-cols-2 divide-x divide-y divide-slate-200 rounded-md border border-slate-200 bg-white sm:grid-cols-4 sm:divide-y-0 lg:col-span-6">
          <div className="px-4 py-3.5">
            <p className="text-xs font-medium text-slate-500">PPA (SCT)</p>
            <p
              className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                resultado.ppa === null
                  ? 'text-slate-400'
                  : resultado.ppa >= 4.0
                    ? 'text-slate-900'
                    : 'text-red-700'
              }`}
            >
              {formatearNota(resultado.ppa)}
            </p>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
              Simple {formatearNota(resultado.promedioSimple)}
            </p>
          </div>

          <div className="px-4 py-3.5">
            <p className="text-xs font-medium text-slate-500">Créditos SCT</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
              {resultado.creditosAprobados}
              <span className="text-sm font-normal text-slate-400">
                /{resultado.creditosCursados}
              </span>
            </p>
            <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
              {avanceCreditos}% aprobado
            </p>
          </div>

          <div className="px-4 py-3.5">
            <p className="text-xs font-medium text-slate-500">Aprobados</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
              {resultado.ramosAprobados}
              <span className="text-sm font-normal text-slate-400">
                /{resultado.ramosEvaluados}
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Nota ≥ 4.0</p>
          </div>

          <div className="px-4 py-3.5">
            <p className="text-xs font-medium text-slate-500">Reprobados</p>
            <p
              className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
                resultado.ramosReprobados > 0 ? 'text-red-700' : 'text-slate-900'
              }`}
            >
              {resultado.ramosReprobados}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500">Nota &lt; 4.0</p>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white/80 px-5 py-3 text-xs text-slate-600 rounded-b-lg">
        <span>Modalidad universitaria: cada ramo se aprueba independientemente con nota ≥ 4.0.</span>
        <span className="font-mono tabular-nums text-slate-500">
          PPA ponderado por créditos SCT
        </span>
      </div>
    </section>
  );
}
