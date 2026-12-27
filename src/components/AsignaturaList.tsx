import { useState, type FormEvent } from 'react';
import {
  Calculator,
  Check,
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  calcularNotaNecesaria,
  calcularPromedioAsignatura,
  formatearNota,
  NOTA_MAXIMA,
  NOTA_MINIMA,
  validarNotaChilena,
} from '../lib/decreto67';
import { formatFirebaseError } from '../lib/firebaseClient';
import type {
  AsignaturaConNotas,
  ConfigRamoUniversitario,
  ModoAcademico,
  Nota,
} from '../types/academic';

interface AsignaturaListProps {
  modo: ModoAcademico;
  asignaturas: AsignaturaConNotas[];
  configRamos: Record<string, ConfigRamoUniversitario>;
  onUpdateCreditos: (asignaturaId: string, creditos: number) => void;
  semestreNombre: string;
  onCreateAsignatura: (nombre: string, esPonderada: boolean, creditos?: number) => Promise<void>;
  onUpdateAsignatura: (id: string, nombre: string, esPonderada: boolean) => Promise<void>;
  onDeleteAsignatura: (id: string) => Promise<void>;
  onCreateNota: (
    asignaturaId: string,
    payload: {
      titulo: string;
      valor: number;
      ponderacion: number;
      fecha: string | null;
    }
  ) => Promise<void>;
  onUpdateNota: (
    notaId: string,
    payload: {
      titulo: string;
      valor: number;
      ponderacion: number;
      fecha: string | null;
    }
  ) => Promise<void>;
  onDeleteNota: (notaId: string) => Promise<void>;
}

export function AsignaturaList({
  modo,
  asignaturas,
  configRamos,
  onUpdateCreditos,
  semestreNombre,
  onCreateAsignatura,
  onUpdateAsignatura,
  onDeleteAsignatura,
  onCreateNota,
  onUpdateNota,
  onDeleteNota,
}: AsignaturaListProps) {
  const isUni = modo === 'universitario';
  const itemSingular = isUni ? 'ramo' : 'asignatura';
  const itemPlural = isUni ? 'Ramos' : 'Asignaturas';

  const [newAsigNombre, setNewAsigNombre] = useState('');
  const [newAsigPonderada, setNewAsigPonderada] = useState(isUni);
  const [newAsigCreditos, setNewAsigCreditos] = useState('5');
  const [creatingAsig, setCreatingAsig] = useState(false);

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [calcOpenIds, setCalcOpenIds] = useState<Record<string, boolean>>({});
  const [calcStateByAsig, setCalcStateByAsig] = useState<
    Record<string, { peso: string; objetivo: string }>
  >({});

  const [editingAsigId, setEditingAsigId] = useState<string | null>(null);
  const [editAsigNombre, setEditAsigNombre] = useState('');
  const [editAsigPonderada, setEditAsigPonderada] = useState(false);

  const todayIso = new Date().toISOString().slice(0, 10);

  const [notaFormByAsig, setNotaFormByAsig] = useState<
    Record<string, { titulo: string; valor: string; ponderacion: string; fecha: string }>
  >({});
  const [notaErrorByAsig, setNotaErrorByAsig] = useState<Record<string, string | null>>({});
  const [submittingNotaAsig, setSubmittingNotaAsig] = useState<string | null>(null);

  const [editingNotaId, setEditingNotaId] = useState<string | null>(null);
  const [editNotaDraft, setEditNotaDraft] = useState<{
    titulo: string;
    valor: string;
    ponderacion: string;
    fecha: string;
  }>({ titulo: '', valor: '', ponderacion: '', fecha: '' });

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !(prev[id] ?? true) }));
  };

  const toggleCalc = (id: string) => {
    setCalcOpenIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const getCalcState = (asig: AsignaturaConNotas, sumaPonderaciones: number) => {
    if (calcStateByAsig[asig.id]) return calcStateByAsig[asig.id];
    const restante = asig.es_ponderada ? Math.max(1, 100 - sumaPonderaciones) : 25;
    return {
      peso: String(Math.min(99, restante)),
      objetivo: '4.0',
    };
  };

  const handleAddAsignatura = async (e: FormEvent) => {
    e.preventDefault();
    if (!newAsigNombre.trim() || creatingAsig) return;
    const parsedCredits = Math.max(1, Math.min(30, Math.round(Number(newAsigCreditos) || 5)));
    setCreatingAsig(true);
    try {
      await onCreateAsignatura(
        newAsigNombre.trim(),
        newAsigPonderada,
        isUni ? parsedCredits : undefined
      );
      setNewAsigNombre('');
    } finally {
      setCreatingAsig(false);
    }
  };

  const handleSaveAsignatura = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingAsigId || !editAsigNombre.trim()) return;
    try {
      await onUpdateAsignatura(editingAsigId, editAsigNombre.trim(), editAsigPonderada);
      setEditingAsigId(null);
    } catch (err) {
      setNotaErrorByAsig((prev) => ({
        ...prev,
        [editingAsigId]: formatFirebaseError(err),
      }));
    }
  };

  const getNotaDraft = (asigId: string) =>
    notaFormByAsig[asigId] ?? {
      titulo: '',
      valor: '',
      ponderacion: '',
      fecha: todayIso,
    };

  const updateNotaDraft = (
    asigId: string,
    field: 'titulo' | 'valor' | 'ponderacion' | 'fecha',
    value: string
  ) => {
    const current = getNotaDraft(asigId);
    setNotaFormByAsig((prev) => ({
      ...prev,
      [asigId]: { ...current, [field]: value },
    }));
  };

  const handleAddNota = async (e: FormEvent, asig: AsignaturaConNotas) => {
    e.preventDefault();
    const draft = getNotaDraft(asig.id);
    const notasActuales = Array.isArray(asig?.notas) ? asig.notas : [];
    const valorNum = Number((draft.valor ?? '').replace(',', '.'));

    if (!validarNotaChilena(valorNum)) {
      setNotaErrorByAsig((prev) => ({
        ...prev,
        [asig.id]: `La nota debe estar entre ${NOTA_MINIMA.toFixed(1)} y ${NOTA_MAXIMA.toFixed(1)}.`,
      }));
      return;
    }

    let ponderacionInt = 100;
    if (asig.es_ponderada) {
      const parsed = Math.round(Number((draft.ponderacion ?? '').replace(',', '.')));
      if (!Number.isFinite(parsed) || parsed < 1 || parsed > 100) {
        setNotaErrorByAsig((prev) => ({
          ...prev,
          [asig.id]: 'Ingresa una ponderación entera entre 1% y 100%.',
        }));
        return;
      }
      ponderacionInt = parsed;
    }

    setNotaErrorByAsig((prev) => ({ ...prev, [asig.id]: null }));
    setSubmittingNotaAsig(asig.id);
    try {
      await onCreateNota(asig.id, {
        titulo: draft.titulo.trim() || `Evaluación ${notasActuales.length + 1}`,
        valor: Number(valorNum.toFixed(1)),
        ponderacion: ponderacionInt,
        fecha: draft.fecha || todayIso,
      });
      setNotaFormByAsig((prev) => ({
        ...prev,
        [asig.id]: { titulo: '', valor: '', ponderacion: '', fecha: todayIso },
      }));
      setExpandedIds((prev) => ({ ...prev, [asig.id]: true }));
    } catch (err) {
      setNotaErrorByAsig((prev) => ({
        ...prev,
        [asig.id]: formatFirebaseError(err),
      }));
    } finally {
      setSubmittingNotaAsig(null);
    }
  };

  const startEditNota = (nota: Nota) => {
    setEditingNotaId(nota.id);
    setEditNotaDraft({
      titulo: nota?.titulo ?? '',
      valor: nota?.valor != null ? Number(nota.valor).toFixed(1) : '4.0',
      ponderacion: String(nota?.ponderacion ?? 100),
      fecha: nota?.fecha || todayIso,
    });
  };

  const handleSaveEditNota = async (e: FormEvent, asig: AsignaturaConNotas) => {
    e.preventDefault();
    if (!editingNotaId) return;
    const valorNum = Number((editNotaDraft.valor ?? '').replace(',', '.'));
    if (!validarNotaChilena(valorNum)) return;

    let ponderacionInt = 100;
    if (asig.es_ponderada) {
      const parsed = Math.round(Number((editNotaDraft.ponderacion ?? '').replace(',', '.')));
      if (!Number.isFinite(parsed) || parsed < 1 || parsed > 100) return;
      ponderacionInt = parsed;
    }

    try {
      await onUpdateNota(editingNotaId, {
        titulo: editNotaDraft.titulo.trim() || 'Evaluación',
        valor: Number(valorNum.toFixed(1)),
        ponderacion: ponderacionInt,
        fecha: editNotaDraft.fecha || todayIso,
      });
      setEditingNotaId(null);
    } catch (err) {
      setNotaErrorByAsig((prev) => ({
        ...prev,
        [asig.id]: formatFirebaseError(err),
      }));
    }
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-col justify-between gap-4 rounded-lg border border-slate-200 bg-white p-4 sm:p-5 lg:flex-row lg:items-end no-print">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            {itemPlural} · {semestreNombre}
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            {isUni
              ? 'Escala 1.0 a 7.0 con ponderación por créditos SCT y calculadora de examen/eximición.'
              : 'Escala 1.0 a 7.0 con redondeo oficial chileno a un decimal (aprobación ≥ 4.0).'}
          </p>
        </div>

        <form onSubmit={handleAddAsignatura} className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <input
            type="text"
            required
            value={newAsigNombre}
            onChange={(e) => setNewAsigNombre(e.target.value)}
            placeholder={isUni ? 'Nuevo ramo (ej. Cálculo I)' : 'Nueva asignatura (ej. Matemática)'}
            className="min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none sm:w-52 sm:text-sm"
          />
          <div className="flex items-center gap-2">
            {isUni && (
              <input
                type="number"
                min={1}
                max={30}
                value={newAsigCreditos}
                onChange={(e) => setNewAsigCreditos(e.target.value)}
                className="min-h-[42px] w-20 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-center font-mono text-sm tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none"
                title="Créditos SCT"
                aria-label="Créditos SCT"
                placeholder="SCT"
              />
            )}
            <select
              value={newAsigPonderada ? 'ponderado' : 'igual'}
              onChange={(e) => setNewAsigPonderada(e.target.value === 'ponderado')}
              className="min-h-[42px] flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-slate-900 focus:outline-none sm:flex-none"
              aria-label="Modo de ponderación"
            >
              <option value="igual">Igual peso</option>
              <option value="ponderado">Ponderada (%)</option>
            </select>
            <button
              type="submit"
              disabled={creatingAsig}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Agregar
            </button>
          </div>
        </form>
      </div>

      {asignaturas.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-900">
            Aún no hay {isUni ? 'ramos' : 'asignaturas'} en {semestreNombre}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {isUni
              ? 'Usa el formulario superior para agregar tus ramos (por ejemplo: Cálculo I, Física, Programación) con sus créditos SCT.'
              : 'Usa el formulario superior para agregar tus ramos (por ejemplo: Lenguaje, Matemática, Historia o Ciencias) y comenzar a registrar notas.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {asignaturas.map((asig) => {
            const isExpanded = expandedIds[asig.id] ?? true;
            const isCalcOpen = Boolean(calcOpenIds[asig.id]);
            const notasList = Array.isArray(asig?.notas) ? asig.notas : [];
            const creditos = configRamos[asig.id]?.creditos ?? 5;
            const res = calcularPromedioAsignatura(
              notasList,
              Boolean(asig?.es_ponderada),
              asig.id,
              asig?.nombre ?? '',
              isUni ? creditos : undefined
            );
            const draft = getNotaDraft(asig.id);
            const notaError = notaErrorByAsig[asig.id];
            const isEditingThisAsig = editingAsigId === asig.id;
            const sumaPonderaciones = notasList.reduce(
              (acc, n) => acc + (n?.ponderacion ?? 0),
              0
            );
            const calcDraft = getCalcState(asig, sumaPonderaciones);
            const calcResult = calcularNotaNecesaria(
              notasList,
              Boolean(asig?.es_ponderada),
              Number((calcDraft.peso || '25').replace(',', '.')),
              Number((calcDraft.objetivo || '4.0').replace(',', '.'))
            );

            return (
              <div
                key={asig.id}
                className="overflow-hidden rounded-lg border border-slate-200 bg-white"
              >
                {/* Cabecera de Asignatura / Ramo */}
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:gap-4 sm:px-5">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => toggleExpand(asig.id)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900 no-print"
                      aria-label={isExpanded ? 'Ocultar notas' : 'Mostrar notas'}
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </button>

                    {isEditingThisAsig ? (
                      <form
                        onSubmit={handleSaveAsignatura}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <input
                          type="text"
                          required
                          value={editAsigNombre}
                          onChange={(e) => setEditAsigNombre(e.target.value)}
                          className="min-h-[38px] rounded border border-slate-300 px-2.5 py-1 text-sm text-slate-900"
                        />
                        <select
                          value={editAsigPonderada ? 'ponderado' : 'igual'}
                          onChange={(e) => setEditAsigPonderada(e.target.value === 'ponderado')}
                          className="min-h-[38px] rounded border border-slate-300 px-2 py-1 text-sm text-slate-700"
                        >
                          <option value="igual">Igual peso</option>
                          <option value="ponderado">Ponderada (%)</option>
                        </select>
                        <button
                          type="submit"
                          className="flex h-9 w-9 items-center justify-center rounded bg-slate-900 text-white hover:bg-slate-800"
                          aria-label={`Guardar ${itemSingular}`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingAsigId(null)}
                          className="flex h-9 w-9 items-center justify-center rounded text-slate-500 hover:bg-slate-100"
                          aria-label="Cancelar edición"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    ) : (
                      <div className="min-w-0">
                        <h4 className="truncate text-base font-semibold text-slate-900">
                          {asig.nombre}
                        </h4>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                          <span>
                            {asig.es_ponderada ? 'Ponderada (%)' : 'Igual peso'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {res.cantidadNotas} {res.cantidadNotas === 1 ? 'nota' : 'notas'}
                          </span>
                          {asig.es_ponderada && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-mono tabular-nums ${
                                  sumaPonderaciones > 100 ? 'font-semibold text-red-700' : ''
                                }`}
                              >
                                {sumaPonderaciones}%
                              </span>
                            </>
                          )}
                          {isUni && (
                            <>
                              <span aria-hidden="true">·</span>
                              <label className="inline-flex items-center gap-1 no-print">
                                <input
                                  type="number"
                                  min={1}
                                  max={30}
                                  value={creditos}
                                  onChange={(e) => {
                                    const next = Math.max(
                                      1,
                                      Math.min(30, Math.round(Number(e.target.value) || 1))
                                    );
                                    onUpdateCreditos(asig.id, next);
                                  }}
                                  className="w-11 rounded border border-slate-200 bg-slate-50 px-1 py-0.5 text-center font-mono text-[11px] tabular-nums text-slate-800 focus:border-slate-900 focus:outline-none"
                                  aria-label={`Créditos SCT de ${asig.nombre}`}
                                />
                                <span>SCT</span>
                              </label>
                              <span className="hidden print:inline font-mono">
                                {creditos} SCT
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3 sm:gap-5">
                    <div className="text-right">
                      <div className="flex items-baseline justify-end gap-1.5">
                        {res.promedioExacto !== null &&
                          res.promedio !== null &&
                          res.promedioExacto.toFixed(2) !== res.promedio.toFixed(1) && (
                            <span className="hidden font-mono text-xs tabular-nums text-slate-400 sm:inline">
                              {res.promedioExacto.toFixed(2)} →
                            </span>
                          )}
                        <span
                          className={`font-mono text-xl font-bold tabular-nums ${
                            res.promedio === null
                              ? 'text-slate-400'
                              : res.aprobada
                                ? 'text-slate-900'
                                : 'text-red-700'
                          }`}
                        >
                          {formatearNota(res.promedio)}
                        </span>
                      </div>
                      <p
                        className={`text-xs font-medium ${
                          res.aprobada === null
                            ? 'text-slate-400'
                            : res.aprobada
                              ? 'text-emerald-700'
                              : 'text-red-700'
                        }`}
                      >
                        {res.aprobada === null
                          ? 'Sin notas'
                          : res.aprobada
                            ? 'Aprobada'
                            : 'Reprobada'}
                      </p>
                    </div>

                    {!isEditingThisAsig && (
                      <div className="flex items-center gap-0.5 border-l border-slate-200 pl-2 sm:pl-3 no-print">
                        <button
                          type="button"
                          onClick={() => toggleCalc(asig.id)}
                          className={`flex h-9 w-9 items-center justify-center rounded ${
                            isCalcOpen
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                          aria-label={`Calcular nota necesaria en ${asig.nombre}`}
                          title="¿Qué nota necesito?"
                        >
                          <Calculator className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingAsigId(asig.id);
                            setEditAsigNombre(asig.nombre);
                            setEditAsigPonderada(asig.es_ponderada);
                          }}
                          className="flex h-9 w-9 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          aria-label={`Editar ${asig.nombre}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteAsignatura(asig.id)}
                          className="flex h-9 w-9 items-center justify-center rounded text-slate-500 hover:bg-red-50 hover:text-red-700"
                          aria-label={`Eliminar ${asig.nombre}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Calculadora inline "¿Qué nota necesito?" */}
                {isCalcOpen && (
                  <div className="border-t border-slate-200 bg-slate-50 px-4 py-3.5 sm:px-5 no-print">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="text-xs font-semibold text-slate-800">
                          ¿Qué nota necesito?
                        </span>

                        {asig.es_ponderada && (
                          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                            <span>Próxima (%)</span>
                            <input
                              type="number"
                              min={1}
                              max={99}
                              value={calcDraft.peso}
                              onChange={(e) =>
                                setCalcStateByAsig((prev) => ({
                                  ...prev,
                                  [asig.id]: { ...calcDraft, peso: e.target.value },
                                }))
                              }
                              className="w-16 rounded border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs tabular-nums text-slate-900"
                            />
                          </label>
                        )}

                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600">
                          <span>Meta</span>
                          <select
                            value={calcDraft.objetivo}
                            onChange={(e) =>
                              setCalcStateByAsig((prev) => ({
                                ...prev,
                                [asig.id]: { ...calcDraft, objetivo: e.target.value },
                              }))
                            }
                            className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs tabular-nums text-slate-900"
                          >
                            <option value="4.0">4.0 (aprobar)</option>
                            <option value="4.5">4.5</option>
                            <option value="5.0">5.0 (eximición)</option>
                            <option value="5.5">5.5 (eximición)</option>
                            <option value="6.0">6.0</option>
                          </select>
                        </label>
                      </div>

                      <p
                        className={`text-xs font-medium ${
                          calcResult.yaAlcanzada
                            ? 'text-emerald-700'
                            : calcResult.alcanzable
                              ? 'text-slate-800'
                              : 'text-red-700'
                        }`}
                      >
                        {calcResult.mensaje}
                      </p>
                    </div>
                  </div>
                )}

                {/* Detalle y CRUD de Notas */}
                {isExpanded && (
                  <div className="border-t border-slate-200 bg-slate-50/50 px-4 py-4 space-y-4 sm:px-5">
                    {notasList.length > 0 && (
                      <>
                        {/* Vista móvil de notas en tarjetas compactas */}
                        <div className="divide-y divide-slate-200 rounded-md border border-slate-200 bg-white sm:hidden">
                          {notasList.map((nota) => {
                            const isEditingThisNota = editingNotaId === nota.id;
                            if (isEditingThisNota) {
                              return (
                                <div key={nota.id} className="space-y-2.5 bg-slate-50 p-3">
                                  <input
                                    type="text"
                                    required
                                    value={editNotaDraft.titulo}
                                    onChange={(e) =>
                                      setEditNotaDraft((d) => ({ ...d, titulo: e.target.value }))
                                    }
                                    className="min-h-[40px] w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                                  />
                                  <div className="grid grid-cols-2 gap-2">
                                    <input
                                      type="number"
                                      min={1.0}
                                      max={7.0}
                                      step="0.1"
                                      inputMode="decimal"
                                      required
                                      value={editNotaDraft.valor}
                                      onChange={(e) =>
                                        setEditNotaDraft((d) => ({ ...d, valor: e.target.value }))
                                      }
                                      className="min-h-[40px] w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums"
                                    />
                                    {asig.es_ponderada ? (
                                      <input
                                        type="number"
                                        min={1}
                                        max={100}
                                        step={1}
                                        inputMode="numeric"
                                        value={editNotaDraft.ponderacion}
                                        onChange={(e) =>
                                          setEditNotaDraft((d) => ({
                                            ...d,
                                            ponderacion: e.target.value,
                                          }))
                                        }
                                        className="min-h-[40px] w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums"
                                        placeholder="Peso %"
                                      />
                                    ) : (
                                      <input
                                        type="date"
                                        value={editNotaDraft.fecha}
                                        onChange={(e) =>
                                          setEditNotaDraft((d) => ({ ...d, fecha: e.target.value }))
                                        }
                                        className="min-h-[40px] w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs"
                                      />
                                    )}
                                  </div>
                                  {asig.es_ponderada && (
                                    <input
                                      type="date"
                                      value={editNotaDraft.fecha}
                                      onChange={(e) =>
                                        setEditNotaDraft((d) => ({ ...d, fecha: e.target.value }))
                                      }
                                      className="min-h-[40px] w-full rounded border border-slate-300 bg-white px-2 py-1.5 font-mono text-xs"
                                    />
                                  )}
                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setEditingNotaId(null)}
                                      className="min-h-[36px] rounded px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200"
                                    >
                                      Cancelar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => handleSaveEditNota(e, asig)}
                                      className="min-h-[36px] rounded bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-800"
                                    >
                                      Guardar
                                    </button>
                                  </div>
                                </div>
                              );
                            }

                            return (
                              <div
                                key={nota.id}
                                className="flex items-center justify-between gap-3 px-3.5 py-3"
                              >
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-medium text-slate-800">
                                    {nota?.titulo || 'Evaluación'}
                                  </p>
                                  <p className="font-mono text-[11px] tabular-nums text-slate-500">
                                    {nota?.fecha || '—'}
                                    {asig.es_ponderada ? ` · ${nota?.ponderacion ?? 100}%` : ''}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span
                                    className={`font-mono text-base font-bold tabular-nums ${
                                      Number(nota?.valor ?? 0) >= 4.0
                                        ? 'text-slate-900'
                                        : 'text-red-700'
                                    }`}
                                  >
                                    {nota?.valor != null ? Number(nota.valor).toFixed(1) : '—'}
                                  </span>
                                  <div className="flex items-center no-print">
                                    <button
                                      type="button"
                                      onClick={() => startEditNota(nota)}
                                      className="flex h-8 w-8 items-center justify-center rounded text-slate-500 hover:bg-slate-100"
                                      aria-label={`Editar ${nota?.titulo || 'nota'}`}
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onDeleteNota(nota.id)}
                                      className="flex h-8 w-8 items-center justify-center rounded text-slate-500 hover:bg-red-50 hover:text-red-700"
                                      aria-label={`Eliminar ${nota?.titulo || 'nota'}`}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Vista escritorio en tabla */}
                        <div className="hidden overflow-x-auto rounded-md border border-slate-200 bg-white sm:block">
                          <table className="w-full text-left text-sm">
                            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                              <tr>
                                <th className="px-3.5 py-2">Título</th>
                                <th className="px-3.5 py-2">Fecha</th>
                                {asig.es_ponderada && (
                                  <th className="px-3.5 py-2 text-right">Ponderación</th>
                                )}
                                <th className="px-3.5 py-2 text-right">Nota</th>
                                <th className="px-3.5 py-2 text-right no-print">Acciones</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                              {notasList.map((nota) => {
                                const isEditingThisNota = editingNotaId === nota.id;

                                if (isEditingThisNota) {
                                  return (
                                    <tr key={nota.id} className="bg-slate-50">
                                      <td className="px-3.5 py-2">
                                        <input
                                          type="text"
                                          required
                                          value={editNotaDraft.titulo}
                                          onChange={(e) =>
                                            setEditNotaDraft((d) => ({
                                              ...d,
                                              titulo: e.target.value,
                                            }))
                                          }
                                          className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                                        />
                                      </td>
                                      <td className="px-3.5 py-2">
                                        <input
                                          type="date"
                                          value={editNotaDraft.fecha}
                                          onChange={(e) =>
                                            setEditNotaDraft((d) => ({
                                              ...d,
                                              fecha: e.target.value,
                                            }))
                                          }
                                          className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs"
                                        />
                                      </td>
                                      {asig.es_ponderada && (
                                        <td className="px-3.5 py-2 text-right">
                                          <input
                                            type="number"
                                            min={1}
                                            max={100}
                                            step={1}
                                            value={editNotaDraft.ponderacion}
                                            onChange={(e) =>
                                              setEditNotaDraft((d) => ({
                                                ...d,
                                                ponderacion: e.target.value,
                                              }))
                                            }
                                            className="w-20 rounded border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs tabular-nums"
                                          />
                                        </td>
                                      )}
                                      <td className="px-3.5 py-2 text-right">
                                        <input
                                          type="number"
                                          min={1.0}
                                          max={7.0}
                                          step="0.1"
                                          required
                                          value={editNotaDraft.valor}
                                          onChange={(e) =>
                                            setEditNotaDraft((d) => ({
                                              ...d,
                                              valor: e.target.value,
                                            }))
                                          }
                                          className="w-20 rounded border border-slate-300 bg-white px-2 py-1 text-right font-mono text-xs tabular-nums"
                                        />
                                      </td>
                                      <td className="px-3.5 py-2 text-right">
                                        <div className="inline-flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={(e) => handleSaveEditNota(e, asig)}
                                            className="rounded bg-slate-900 p-1 text-white hover:bg-slate-800"
                                            aria-label="Guardar nota"
                                          >
                                            <Check className="h-3.5 w-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setEditingNotaId(null)}
                                            className="rounded p-1 text-slate-500 hover:bg-slate-200"
                                            aria-label="Cancelar edición"
                                          >
                                            <X className="h-3.5 w-3.5" />
                                          </button>
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                }

                                return (
                                  <tr key={nota.id} className="hover:bg-slate-50/80">
                                    <td className="px-3.5 py-2 font-medium text-slate-800">
                                      {nota?.titulo || 'Evaluación'}
                                    </td>
                                    <td className="px-3.5 py-2 font-mono text-xs tabular-nums text-slate-500">
                                      {nota?.fecha || '—'}
                                    </td>
                                    {asig.es_ponderada && (
                                      <td className="px-3.5 py-2 text-right font-mono text-xs tabular-nums text-slate-600">
                                        {nota?.ponderacion ?? 100}%
                                      </td>
                                    )}
                                    <td
                                      className={`px-3.5 py-2 text-right font-mono font-semibold tabular-nums ${
                                        Number(nota?.valor ?? 0) >= 4.0
                                          ? 'text-slate-900'
                                          : 'text-red-700'
                                      }`}
                                    >
                                      {nota?.valor != null ? Number(nota.valor).toFixed(1) : '—'}
                                    </td>
                                    <td className="px-3.5 py-2 text-right no-print">
                                      <div className="inline-flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => startEditNota(nota)}
                                          className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                          aria-label={`Editar ${nota?.titulo || 'nota'}`}
                                        >
                                          <Pencil className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => onDeleteNota(nota.id)}
                                          className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700"
                                          aria-label={`Eliminar ${nota?.titulo || 'nota'}`}
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}

                    {/* Formulario inline para agregar nota (adaptado a celular y escritorio) */}
                    <form
                      onSubmit={(e) => handleAddNota(e, asig)}
                      className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-end no-print"
                    >
                      <div className="col-span-2 sm:min-w-[180px] sm:flex-1">
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Título de evaluación
                        </label>
                        <input
                          type="text"
                          value={draft.titulo}
                          onChange={(e) => updateNotaDraft(asig.id, 'titulo', e.target.value)}
                          placeholder={`Evaluación ${notasList.length + 1}`}
                          className="min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none sm:min-h-[38px] sm:text-sm"
                        />
                      </div>

                      <div className={asig.es_ponderada ? 'col-span-1 sm:w-24' : 'col-span-1 sm:w-24'}>
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Nota (1.0–7.0)
                        </label>
                        <input
                          type="number"
                          required
                          inputMode="decimal"
                          min={1.0}
                          max={7.0}
                          step="0.1"
                          value={draft.valor}
                          onChange={(e) => updateNotaDraft(asig.id, 'valor', e.target.value)}
                          placeholder="5.5"
                          className="min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-right font-mono text-base tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none sm:min-h-[38px] sm:text-sm"
                        />
                      </div>

                      {asig.es_ponderada && (
                        <div className="col-span-1 sm:w-24">
                          <label className="mb-1 block text-[11px] font-medium text-slate-500">
                            Peso (%)
                          </label>
                          <input
                            type="number"
                            required
                            inputMode="numeric"
                            min={1}
                            max={100}
                            step={1}
                            value={draft.ponderacion}
                            onChange={(e) =>
                              updateNotaDraft(asig.id, 'ponderacion', e.target.value)
                            }
                            placeholder="25"
                            className="min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-right font-mono text-base tabular-nums text-slate-900 focus:border-slate-900 focus:outline-none sm:min-h-[38px] sm:text-sm"
                          />
                        </div>
                      )}

                      <div className={asig.es_ponderada ? 'col-span-2 sm:w-36' : 'col-span-1 sm:w-36'}>
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Fecha
                        </label>
                        <input
                          type="date"
                          value={draft.fecha}
                          onChange={(e) => updateNotaDraft(asig.id, 'fecha', e.target.value)}
                          className="min-h-[42px] w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-700 focus:border-slate-900 focus:outline-none sm:min-h-[38px]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submittingNotaAsig === asig.id}
                        className="col-span-2 inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md border border-slate-900 bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0 sm:min-h-[38px] sm:py-1.5"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Añadir nota
                      </button>
                    </form>

                    {notaError && (
                      <p className="text-xs font-medium text-red-700">{notaError}</p>
                    )}

                    {asig.es_ponderada && sumaPonderaciones > 100 && (
                      <p className="text-xs font-medium text-amber-800">
                        Atención: la suma de ponderaciones supera el 100% ({sumaPonderaciones}%). El
                        cálculo normaliza proporcionalmente sobre el peso ingresado.
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
