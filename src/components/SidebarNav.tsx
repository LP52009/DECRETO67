import { useState, type FormEvent } from 'react';
import {
  Building2,
  Calendar,
  Check,
  GraduationCap,
  Layers,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Colegio, ModoAcademico, Semestre } from '../types/academic';

export type VistaSeleccion =
  | { tipo: 'semestre'; semestreId: string }
  | { tipo: 'anual'; anio: number };

interface SidebarNavProps {
  modo: ModoAcademico;
  colegios: Colegio[];
  selectedColegioId: string | null;
  onSelectColegio: (id: string) => void;
  onCreateColegio: (nombre: string, comuna: string) => Promise<void>;
  onUpdateColegio: (id: string, nombre: string, comuna: string) => Promise<void>;
  onDeleteColegio: (id: string) => Promise<void>;
  semestres: Semestre[];
  vista: VistaSeleccion | null;
  onSelectVista: (vista: VistaSeleccion) => void;
  onCreateSemestre: (nombre: string, anio: number, activo: boolean) => Promise<void>;
  onUpdateSemestre: (id: string, nombre: string, anio: number, activo: boolean) => Promise<void>;
  onDeleteSemestre: (id: string) => Promise<void>;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function SidebarNav({
  modo,
  colegios,
  selectedColegioId,
  onSelectColegio,
  onCreateColegio,
  onUpdateColegio,
  onDeleteColegio,
  semestres,
  vista,
  onSelectVista,
  onCreateSemestre,
  onUpdateSemestre,
  onDeleteSemestre,
  mobileOpen = false,
  onCloseMobile,
}: SidebarNavProps) {
  const isUni = modo === 'universitario';
  const instLabelPlural = isUni ? 'Universidades' : 'Colegios';
  const instPlaceholder = isUni ? 'Nombre de la U / Instituto' : 'Nombre del colegio';
  const subPlaceholder = isUni ? 'Carrera o facultad (opcional)' : 'Comuna (opcional)';
  const emptyInstText = isUni
    ? 'Agrega tu universidad o instituto para comenzar.'
    : 'Agrega tu primer colegio para comenzar.';
  const emptySemText = isUni
    ? 'Crea Semestre 1 o Semestre 2 para registrar ramos.'
    : 'Crea Semestre 1 o Semestre 2 para registrar asignaturas.';

  const [showAddColegio, setShowAddColegio] = useState(false);
  const [newColegioNombre, setNewColegioNombre] = useState('');
  const [newColegioComuna, setNewColegioComuna] = useState('');
  const [editingColegioId, setEditingColegioId] = useState<string | null>(null);
  const [editColegioNombre, setEditColegioNombre] = useState('');
  const [editColegioComuna, setEditColegioComuna] = useState('');

  const [showAddSemestre, setShowAddSemestre] = useState(false);
  const [newSemestreNombre, setNewSemestreNombre] = useState('Semestre 1');
  const [newSemestreAnio, setNewSemestreAnio] = useState(new Date().getFullYear());
  const [newSemestreActivo, setNewSemestreActivo] = useState(true);

  const [editingSemestreId, setEditingSemestreId] = useState<string | null>(null);
  const [editSemestreNombre, setEditSemestreNombre] = useState('');
  const [editSemestreAnio, setEditSemestreAnio] = useState(new Date().getFullYear());
  const [editSemestreActivo, setEditSemestreActivo] = useState(true);

  const [busy, setBusy] = useState(false);

  const handleAddColegio = async (e: FormEvent) => {
    e.preventDefault();
    if (!newColegioNombre.trim() || busy) return;
    setBusy(true);
    try {
      await onCreateColegio(newColegioNombre.trim(), newColegioComuna.trim());
      setNewColegioNombre('');
      setNewColegioComuna('');
      setShowAddColegio(false);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEditColegio = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingColegioId || !editColegioNombre.trim() || busy) return;
    setBusy(true);
    try {
      await onUpdateColegio(editingColegioId, editColegioNombre.trim(), editColegioComuna.trim());
      setEditingColegioId(null);
    } finally {
      setBusy(false);
    }
  };

  const handleAddSemestre = async (e: FormEvent) => {
    e.preventDefault();
    if (!newSemestreNombre.trim() || busy) return;
    setBusy(true);
    try {
      await onCreateSemestre(newSemestreNombre.trim(), newSemestreAnio, newSemestreActivo);
      setShowAddSemestre(false);
      setNewSemestreNombre(newSemestreNombre.includes('1') ? 'Semestre 2' : 'Semestre 1');
      setNewSemestreActivo(true);
      onCloseMobile?.();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEditSemestre = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingSemestreId || !editSemestreNombre.trim() || busy) return;
    setBusy(true);
    try {
      await onUpdateSemestre(
        editingSemestreId,
        editSemestreNombre.trim(),
        editSemestreAnio,
        editSemestreActivo
      );
      setEditingSemestreId(null);
    } finally {
      setBusy(false);
    }
  };

  const aniosDisponibles = Array.from(new Set(semestres.map((s) => s.anio))).sort((a, b) => b - a);
  const InstitutionIcon = isUni ? GraduationCap : Building2;

  const content = (
    <div className="space-y-6 p-5">
      {/* Mobile drawer header */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-3 lg:hidden">
        <span className="font-display text-base font-bold text-slate-900">
          Menú académico
        </span>
        <button
          type="button"
          onClick={onCloseMobile}
          className="flex h-9 w-9 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100"
          aria-label="Cerrar menú"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Sección Colegios / Universidades */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <InstitutionIcon className="h-3.5 w-3.5" />
            <span>{instLabelPlural}</span>
          </div>
          <button
            type="button"
            onClick={() => setShowAddColegio((v) => !v)}
            className="inline-flex min-h-[34px] items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Nuevo
          </button>
        </div>

        {showAddColegio && (
          <form
            onSubmit={handleAddColegio}
            className="space-y-2 rounded-md border border-slate-200 bg-slate-50 p-3"
          >
            <input
              type="text"
              required
              value={newColegioNombre}
              onChange={(e) => setNewColegioNombre(e.target.value)}
              placeholder={instPlaceholder}
              className="min-h-[40px] w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
            <input
              type="text"
              value={newColegioComuna}
              onChange={(e) => setNewColegioComuna(e.target.value)}
              placeholder={subPlaceholder}
              className="min-h-[40px] w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddColegio(false)}
                className="min-h-[36px] rounded px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[36px] rounded bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
              >
                Guardar
              </button>
            </div>
          </form>
        )}

        {colegios.length === 0 ? (
          <p className="rounded-md border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
            {emptyInstText}
          </p>
        ) : (
          <ul className="space-y-1">
            {colegios.map((col) => {
              const isSelected = col.id === selectedColegioId;
              const isEditing = editingColegioId === col.id;

              if (isEditing) {
                return (
                  <li key={col.id} className="rounded-md border border-slate-200 bg-slate-50 p-2.5">
                    <form onSubmit={handleSaveEditColegio} className="space-y-2">
                      <input
                        type="text"
                        required
                        value={editColegioNombre}
                        onChange={(e) => setEditColegioNombre(e.target.value)}
                        className="min-h-[36px] w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                      />
                      <input
                        type="text"
                        value={editColegioComuna}
                        onChange={(e) => setEditColegioComuna(e.target.value)}
                        placeholder={isUni ? 'Carrera / facultad' : 'Comuna'}
                        className="min-h-[36px] w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingColegioId(null)}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-200"
                          aria-label="Cancelar edición"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="submit"
                          className="rounded bg-slate-900 p-1.5 text-white hover:bg-slate-800"
                          aria-label="Guardar"
                        >
                          <Check className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </form>
                  </li>
                );
              }

              return (
                <li
                  key={col.id}
                  className={`group flex min-h-[44px] items-center justify-between rounded-md px-2.5 py-2 transition-colors ${
                    isSelected ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectColegio(col.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="truncate text-sm font-medium">{col.nombre}</div>
                    {col.comuna && (
                      <div
                        className={`truncate text-[11px] ${
                          isSelected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        {col.comuna}
                      </div>
                    )}
                  </button>
                  <div className="ml-2 flex items-center gap-0.5 opacity-80 group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingColegioId(col.id);
                        setEditColegioNombre(col.nombre);
                        setEditColegioComuna(col.comuna || '');
                      }}
                      className={`rounded p-1.5 ${
                        isSelected ? 'hover:bg-slate-800' : 'hover:bg-slate-200'
                      }`}
                      aria-label={`Editar ${col.nombre}`}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteColegio(col.id)}
                      className={`rounded p-1.5 ${
                        isSelected
                          ? 'hover:bg-red-900/60 hover:text-red-200'
                          : 'hover:bg-red-50 hover:text-red-700'
                      }`}
                      aria-label={`Eliminar ${col.nombre}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Sección Semestres y Consolidado Anual */}
      {selectedColegioId && (
        <section className="space-y-3 border-t border-slate-200 pt-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <Calendar className="h-3.5 w-3.5" />
              <span>Semestres y años</span>
            </div>
            <button
              type="button"
              onClick={() => setShowAddSemestre((v) => !v)}
              className="inline-flex min-h-[34px] items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              Nuevo
            </button>
          </div>

          {showAddSemestre && (
            <form
              onSubmit={handleAddSemestre}
              className="space-y-2.5 rounded-md border border-slate-200 bg-slate-50 p-3"
            >
              <input
                type="text"
                required
                value={newSemestreNombre}
                onChange={(e) => setNewSemestreNombre(e.target.value)}
                placeholder="Ej. Semestre 1"
                className="min-h-[40px] w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <input
                  type="number"
                  required
                  min={2000}
                  max={2100}
                  value={newSemestreAnio}
                  onChange={(e) => setNewSemestreAnio(Number(e.target.value))}
                  className="min-h-[38px] w-24 rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm tabular-nums text-slate-900"
                  aria-label="Año"
                />
                <label className="flex items-center gap-1.5 text-xs text-slate-700 select-none">
                  <input
                    type="checkbox"
                    checked={newSemestreActivo}
                    onChange={(e) => setNewSemestreActivo(e.target.checked)}
                    className="rounded border-slate-300 text-slate-900"
                  />
                  Activo
                </label>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddSemestre(false)}
                  className="min-h-[36px] rounded px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[36px] rounded bg-slate-900 px-3 py-1 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  Guardar
                </button>
              </div>
            </form>
          )}

          {semestres.length === 0 ? (
            <p className="rounded-md border border-dashed border-slate-200 px-3 py-4 text-center text-xs text-slate-500">
              {emptySemText}
            </p>
          ) : (
            <div className="space-y-4">
              {aniosDisponibles.map((anio) => {
                const semestresDelAnio = semestres
                  .filter((s) => s.anio === anio)
                  .sort((a, b) => (a.nombre ?? '').localeCompare(b.nombre ?? '', 'es'));
                const isAnualSelected = vista?.tipo === 'anual' && vista.anio === anio;

                return (
                  <div key={anio} className="space-y-1">
                    <div className="flex items-center justify-between px-1">
                      <span className="font-mono text-xs font-semibold tabular-nums text-slate-500">
                        Año {anio}
                      </span>
                    </div>

                    <ul className="space-y-1">
                      {semestresDelAnio.map((sem) => {
                        const isSelected =
                          vista?.tipo === 'semestre' && vista.semestreId === sem.id;
                        const isEditing = editingSemestreId === sem.id;

                        if (isEditing) {
                          return (
                            <li
                              key={sem.id}
                              className="rounded-md border border-slate-200 bg-slate-50 p-2.5"
                            >
                              <form onSubmit={handleSaveEditSemestre} className="space-y-2">
                                <input
                                  type="text"
                                  required
                                  value={editSemestreNombre}
                                  onChange={(e) => setEditSemestreNombre(e.target.value)}
                                  className="min-h-[36px] w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900"
                                />
                                <div className="flex items-center justify-between gap-2">
                                  <input
                                    type="number"
                                    required
                                    min={2000}
                                    max={2100}
                                    value={editSemestreAnio}
                                    onChange={(e) => setEditSemestreAnio(Number(e.target.value))}
                                    className="min-h-[36px] w-20 rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs tabular-nums"
                                  />
                                  <label className="flex items-center gap-1.5 text-xs text-slate-700">
                                    <input
                                      type="checkbox"
                                      checked={editSemestreActivo}
                                      onChange={(e) => setEditSemestreActivo(e.target.checked)}
                                    />
                                    Activo
                                  </label>
                                </div>
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditingSemestreId(null)}
                                    className="rounded p-1.5 text-slate-500 hover:bg-slate-200"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="submit"
                                    className="rounded bg-slate-900 p-1.5 text-white hover:bg-slate-800"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </form>
                            </li>
                          );
                        }

                        return (
                          <li
                            key={sem.id}
                            className={`group flex min-h-[42px] items-center justify-between rounded-md px-2.5 py-2 text-sm transition-colors ${
                              isSelected
                                ? 'bg-slate-100 font-semibold text-slate-900'
                                : 'text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                onSelectVista({ tipo: 'semestre', semestreId: sem.id });
                                onCloseMobile?.();
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <span className="block truncate">{sem.nombre}</span>
                              {!sem.activo && (
                                <span className="block text-[11px] font-normal text-slate-400">
                                  Cerrado
                                </span>
                              )}
                            </button>
                            <div className="ml-2 flex items-center gap-0.5 opacity-80 group-hover:opacity-100">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingSemestreId(sem.id);
                                  setEditSemestreNombre(sem.nombre);
                                  setEditSemestreAnio(sem.anio);
                                  setEditSemestreActivo(sem.activo);
                                }}
                                className="rounded p-1.5 hover:bg-slate-200"
                                aria-label={`Editar ${sem.nombre}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteSemestre(sem.id)}
                                className="rounded p-1.5 hover:bg-red-50 hover:text-red-700"
                                aria-label={`Eliminar ${sem.nombre}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </li>
                        );
                      })}

                      <li>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectVista({ tipo: 'anual', anio });
                            onCloseMobile?.();
                          }}
                          className={`flex min-h-[40px] w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                            isAnualSelected
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          <Layers className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">Consolidado Anual {anio}</span>
                        </button>
                      </li>
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );

  return (
    <>
      {/* Drawer en celulares y tablets */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-slate-900/50 lg:hidden no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Navegación académica"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile?.();
          }}
        >
          <aside className="h-full w-80 max-w-[88vw] overflow-y-auto bg-white shadow-xl">
            {content}
          </aside>
        </div>
      )}

      {/* Sidebar fija en escritorio */}
      <aside className="hidden w-72 shrink-0 border-r border-slate-200 bg-white lg:block no-print">
        {content}
      </aside>
    </>
  );
}
