import { formatearNota, type ResultadoAsignatura } from '../lib/decreto67';
import type { ModoAcademico } from '../types/academic';

interface AnnualSummaryTableProps {
  anio: number;
  modo: ModoAcademico;
  asignaturasAnuales: ResultadoAsignatura[];
}

export function AnnualSummaryTable({ anio, modo, asignaturasAnuales }: AnnualSummaryTableProps) {
  const isUni = modo === 'universitario';

  return (
    <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <div className="border-b border-slate-200 px-4 py-4 sm:px-5">
        <h3 className="text-base font-semibold text-slate-900">
          Consolidado Anual {anio} por {isUni ? 'Ramo' : 'Asignatura'}
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          {isUni
            ? `Promedia los ramos homónimos cursados en el año ${anio} con redondeo chileno a un decimal.`
            : `Promedia las asignaturas homónimas entre los semestres del año ${anio} aplicando redondeo chileno a un decimal para determinar la promoción anual según el Decreto 67.`}
        </p>
      </div>

      {asignaturasAnuales.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-slate-500">
          No hay {isUni ? 'ramos registrados' : 'asignaturas registradas'} en los semestres del año{' '}
          {anio}.
        </div>
      ) : (
        <>
          {/* Vista móvil en tarjetas */}
          <div className="divide-y divide-slate-200 md:hidden">
            {asignaturasAnuales.map((asig) => (
              <div key={asig.id} className="space-y-2 px-4 py-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900">{asig.nombre}</p>
                    <p className="text-xs text-slate-500">
                      {asig.cantidadNotas} {asig.cantidadNotas === 1 ? 'nota' : 'notas'}
                      {isUni ? ` · ${asig.creditos ?? 5} SCT` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`font-mono text-lg font-bold tabular-nums ${
                        asig.promedio === null
                          ? 'text-slate-400'
                          : asig.aprobada
                            ? 'text-slate-900'
                            : 'text-red-700'
                      }`}
                    >
                      {formatearNota(asig.promedio)}
                    </p>
                    <p
                      className={`text-xs font-medium ${
                        asig.aprobada === null
                          ? 'text-slate-400'
                          : asig.aprobada
                            ? 'text-emerald-700'
                            : 'text-red-700'
                      }`}
                    >
                      {asig.aprobada === null
                        ? 'Pendiente'
                        : asig.aprobada
                          ? 'Aprobada'
                          : 'Reprobada'}
                    </p>
                  </div>
                </div>
                {asig.detalleSemestres && asig.detalleSemestres.length > 0 && (
                  <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs text-slate-600">
                    {asig.detalleSemestres.map((d, idx) => (
                      <span key={`${asig.id}-${d.semestreNombre}-${idx}`}>
                        {idx > 0 && <span className="mr-2 text-slate-300">·</span>}
                        {d.semestreNombre}:{' '}
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            d.promedio >= 4.0 ? 'text-slate-900' : 'text-red-700'
                          }`}
                        >
                          {formatearNota(d.promedio)}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Vista escritorio en tabla */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">{isUni ? 'Ramo' : 'Asignatura'}</th>
                  <th className="px-5 py-3">Detalle por período</th>
                  {isUni && <th className="px-5 py-3 text-right">SCT</th>}
                  <th className="px-5 py-3 text-right">Notas</th>
                  <th className="px-5 py-3 text-right">Promedio anual</th>
                  <th className="px-5 py-3 text-right">Situación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {asignaturasAnuales.map((asig) => (
                  <tr key={asig.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-medium text-slate-900">{asig.nombre}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {asig.detalleSemestres && asig.detalleSemestres.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          {asig.detalleSemestres.map((d, idx) => (
                            <span key={`${asig.id}-${d.semestreNombre}-${idx}`}>
                              {idx > 0 && <span className="mr-2 text-slate-300">·</span>}
                              {d.semestreNombre}:{' '}
                              <span
                                className={`font-mono font-semibold tabular-nums ${
                                  d.promedio >= 4.0 ? 'text-slate-900' : 'text-red-700'
                                }`}
                              >
                                {formatearNota(d.promedio)}
                              </span>
                            </span>
                          ))}
                        </div>
                      ) : (
                        'Sin evaluaciones'
                      )}
                    </td>
                    {isUni && (
                      <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-slate-500">
                        {asig.creditos ?? 5}
                      </td>
                    )}
                    <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-slate-500">
                      {asig.cantidadNotas}
                    </td>
                    <td
                      className={`px-5 py-3.5 text-right font-mono text-base font-bold tabular-nums ${
                        asig.promedio === null
                          ? 'text-slate-400'
                          : asig.aprobada
                            ? 'text-slate-900'
                            : 'text-red-700'
                      }`}
                    >
                      {formatearNota(asig.promedio)}
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs font-medium">
                      {asig.aprobada === null ? (
                        <span className="text-slate-400">Pendiente</span>
                      ) : asig.aprobada ? (
                        <span className="text-emerald-700">Aprobada</span>
                      ) : (
                        <span className="text-red-700">Reprobada</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
