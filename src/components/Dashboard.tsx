import { useCallback, useEffect, useMemo, useState } from 'react';
import { signOut, type User } from 'firebase/auth';
import { LogOut, Menu, Share2 } from 'lucide-react';
import {
  calcularPromedioAsignatura,
  consolidarAnualDecreto67,
  evaluarDecreto67,
  evaluarUniversitario,
} from '../lib/decreto67';
import { auth, formatFirebaseError } from '../lib/firebaseClient';
import {
  createAsignaturaFS,
  createColegioFS,
  createNotaFS,
  createSemestreFS,
  deleteAsignaturaFS,
  deleteColegioFS,
  deleteNotaFS,
  deleteSemestreFS,
  ensureUserProfile,
  loadFirestoreWorkspace,
  updateAsignaturaFS,
  updateColegioFS,
  updateNotaFS,
  updateSemestreFS,
} from '../lib/firestoreStore';
import type { Session } from '@supabase/supabase-js';
import { LOCAL_USER_ID, localStore } from '../lib/localStore';
import { formatSupabaseError, supabase } from '../lib/supabaseClient';
import {
  createAsignaturaSB,
  createColegioSB,
  createNotaSB,
  createSemestreSB,
  deleteAsignaturaSB,
  deleteColegioSB,
  deleteNotaSB,
  deleteSemestreSB,
  loadSupabaseWorkspace,
  updateAsignaturaSB,
  updateColegioSB,
  updateNotaSB,
  updateSemestreSB,
} from '../lib/supabaseStore';
import type {
  AsignaturaConNotas,
  Colegio,
  ConfigRamoUniversitario,
  ModoAcademico,
  Nota,
  Profile,
  Semestre,
  SharedReportPayload,
} from '../types/academic';
import { AnnualSummaryTable } from './AnnualSummaryTable';
import { AsignaturaList } from './AsignaturaList';
import { Decreto67Panel } from './Decreto67Panel';
import { DownloadMenu } from './DownloadMenu';
import { PWAInstallButton } from './PWAInstallButton';
import { ShareModal } from './ShareModal';
import { SidebarNav, type VistaSeleccion } from './SidebarNav';
import { UniversitySummaryPanel } from './UniversitySummaryPanel';

interface DashboardProps {
  user: User | null;
  supabaseSession?: Session | null;
  isLocalMode?: boolean;
  onExitLocalMode?: () => void;
}

function getModoKey(userId: string) {
  return `promedia67_modo_${userId || 'default'}`;
}

function getConfigRamosKey(userId: string) {
  return `promedia67_ramos_cfg_${userId || 'default'}`;
}

export function Dashboard({
  user,
  supabaseSession = null,
  isLocalMode = false,
  onExitLocalMode,
}: DashboardProps) {
  const isSupabaseMode = !isLocalMode && !user && Boolean(supabaseSession?.user?.id);
  const userId = isLocalMode
    ? LOCAL_USER_ID
    : isSupabaseMode
      ? (supabaseSession?.user?.id ?? '')
      : (user?.uid ?? '');
  const userEmail = isSupabaseMode ? (supabaseSession?.user?.email ?? '') : (user?.email ?? '');
  const supabaseFullName =
    typeof supabaseSession?.user?.user_metadata?.nombre_completo === 'string'
      ? supabaseSession.user.user_metadata.nombre_completo.trim()
      : '';

  const [modo, setModo] = useState<ModoAcademico>(() => {
    try {
      const saved = localStorage.getItem(getModoKey(userId));
      return saved === 'universitario' ? 'universitario' : 'escolar';
    } catch {
      return 'escolar';
    }
  });

  const [configRamos, setConfigRamos] = useState<Record<string, ConfigRamoUniversitario>>(() => {
    try {
      const raw = localStorage.getItem(getConfigRamosKey(userId));
      return raw ? (JSON.parse(raw) as Record<string, ConfigRamoUniversitario>) : {};
    } catch {
      return {};
    }
  });

  const [profile, setProfile] = useState<Profile | null>(null);
  const [colegios, setColegios] = useState<Colegio[]>([]);
  const [semestres, setSemestres] = useState<Semestre[]>([]);
  const [asignaturas, setAsignaturas] = useState<AsignaturaConNotas[]>([]);

  const [selectedColegioId, setSelectedColegioId] = useState<string | null>(null);
  const [vista, setVista] = useState<VistaSeleccion | null>(null);

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);

  const handleChangeModo = (next: ModoAcademico) => {
    setModo(next);
    try {
      localStorage.setItem(getModoKey(userId), next);
    } catch {
      // ignore storage errors
    }
  };

  const handleUpdateCreditos = (asignaturaId: string, creditos: number) => {
    setConfigRamos((prev) => {
      const updated = {
        ...prev,
        [asignaturaId]: {
          creditos,
          notaEximicion: prev[asignaturaId]?.notaEximicion ?? 5.0,
        },
      };
      try {
        localStorage.setItem(getConfigRamosKey(userId), JSON.stringify(updated));
      } catch {
        // ignore storage errors
      }
      return updated;
    });
  };

  const loadWorkspace = useCallback(async () => {
    if (!userId) {
      setLoadingInitial(false);
      return;
    }

    setErrorBanner(null);
    if (isLocalMode) {
      const local = localStore.loadWorkspace();
      const notasPorAsig = new Map<string, Nota[]>();
      for (const n of local.notas) {
        if (!n?.asignatura_id) continue;
        const list = notasPorAsig.get(n.asignatura_id) ?? [];
        list.push(n);
        notasPorAsig.set(n.asignatura_id, list);
      }
      const asigsConNotas: AsignaturaConNotas[] = local.asignaturas.map((a) => ({
        ...a,
        notas: notasPorAsig.get(a.id) ?? [],
      }));
      setProfile(local.profile);
      setColegios(local.colegios);
      setSemestres(local.semestres);
      setAsignaturas(asigsConNotas);
      setSelectedColegioId((prevCol) => {
        if (prevCol && local.colegios.some((c) => c.id === prevCol)) return prevCol;
        return local.colegios[0]?.id ?? null;
      });
      setLoadingInitial(false);
      return;
    }

    try {
      if (isSupabaseMode) {
        const data = await loadSupabaseWorkspace(userId, userEmail, supabaseFullName);
        if (data.profileError) setErrorBanner(data.profileError);
        if (data.profile) setProfile(data.profile);

        const notasPorAsig = new Map<string, Nota[]>();
        for (const n of data.notas) {
          if (!n?.asignatura_id) continue;
          const list = notasPorAsig.get(n.asignatura_id) ?? [];
          list.push(n);
          notasPorAsig.set(n.asignatura_id, list);
        }
        const asigsConNotas: AsignaturaConNotas[] = data.asignaturas.map((a) => ({
          ...a,
          notas: notasPorAsig.get(a.id) ?? [],
        }));
        setColegios(data.colegios);
        setSemestres(data.semestres);
        setAsignaturas(asigsConNotas);
        setSelectedColegioId((prevCol) => {
          if (prevCol && data.colegios.some((c) => c.id === prevCol)) return prevCol;
          return data.colegios[0]?.id ?? null;
        });
        return;
      }

      if (!user) {
        setLoadingInitial(false);
        return;
      }
      const [prof, data] = await Promise.all([
        ensureUserProfile(user),
        loadFirestoreWorkspace(user.uid),
      ]);

      setProfile(prof);

      const notasPorAsig = new Map<string, Nota[]>();
      for (const n of data.notas) {
        if (!n?.asignatura_id) continue;
        const list = notasPorAsig.get(n.asignatura_id) ?? [];
        list.push(n);
        notasPorAsig.set(n.asignatura_id, list);
      }

      const asigsConNotas: AsignaturaConNotas[] = data.asignaturas.map((a) => ({
        ...a,
        notas: notasPorAsig.get(a.id) ?? [],
      }));

      setColegios(data.colegios);
      setSemestres(data.semestres);
      setAsignaturas(asigsConNotas);

      setSelectedColegioId((prevCol) => {
        if (prevCol && data.colegios.some((c) => c.id === prevCol)) return prevCol;
        return data.colegios[0]?.id ?? null;
      });
    } catch (err) {
      setErrorBanner(isSupabaseMode ? formatSupabaseError(err) : formatFirebaseError(err));
    } finally {
      setLoadingInitial(false);
    }
  }, [isLocalMode, isSupabaseMode, supabaseFullName, user, userEmail, userId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const semestresDelColegio = useMemo(
    () => semestres.filter((s) => s.colegio_id === selectedColegioId),
    [semestres, selectedColegioId]
  );

  useEffect(() => {
    if (!selectedColegioId) {
      setVista(null);
      return;
    }

    if (semestresDelColegio.length === 0) {
      setVista(null);
      return;
    }

    setVista((prev) => {
      if (prev?.tipo === 'semestre' && semestresDelColegio.some((s) => s.id === prev.semestreId)) {
        return prev;
      }
      if (prev?.tipo === 'anual' && semestresDelColegio.some((s) => s.anio === prev.anio)) {
        return prev;
      }
      const activo = semestresDelColegio.find((s) => s.activo) ?? semestresDelColegio[0];
      return { tipo: 'semestre', semestreId: activo.id };
    });
  }, [selectedColegioId, semestresDelColegio]);

  const selectedColegio = colegios.find((c) => c.id === selectedColegioId) ?? null;

  const activeSemestre =
    vista?.tipo === 'semestre'
      ? semestresDelColegio.find((s) => s.id === vista.semestreId) ?? null
      : null;

  // CRUD Colegios / Universidades
  const handleCreateColegio = async (nombre: string, comuna: string) => {
    if (!userId) return;
    if (isLocalMode) {
      const created = localStore.createColegio(nombre, comuna);
      setColegios((prev) => [...prev, created]);
      setSelectedColegioId(created.id);
      return;
    }
    try {
      const created = isSupabaseMode
        ? await createColegioSB(userId, nombre, comuna)
        : await createColegioFS(userId, nombre, comuna);
      setColegios((prev) => [...prev, created]);
      setSelectedColegioId(created.id);
    } catch (err) {
      setErrorBanner(isSupabaseMode ? formatSupabaseError(err) : formatFirebaseError(err));
    }
  };

  const handleUpdateColegio = async (id: string, nombre: string, comuna: string) => {
    if (isLocalMode) {
      const updated = localStore.updateColegio(id, nombre, comuna);
      if (updated) {
        setColegios((prev) => prev.map((c) => (c.id === id ? updated : c)));
      }
      return;
    }
    try {
      const updated = isSupabaseMode
        ? await updateColegioSB(id, nombre, comuna)
        : await updateColegioFS(userId, id, nombre, comuna);
      setColegios((prev) => prev.map((c) => (c.id === id ? updated : c)));
    } catch (err) {
      setErrorBanner(isSupabaseMode ? formatSupabaseError(err) : formatFirebaseError(err));
    }
  };

  const handleDeleteColegio = async (id: string) => {
    const removedSemIds = new Set(semestres.filter((s) => s.colegio_id === id).map((s) => s.id));
    const removedAsigs = asignaturas.filter((a) => removedSemIds.has(a.semestre_id));
    const removedAsigIds = removedAsigs.map((a) => a.id);
    const removedNotaIds = removedAsigs.flatMap((a) => a.notas.map((n) => n.id));

    if (isLocalMode) {
      localStore.deleteColegio(id);
    } else {
      try {
        if (isSupabaseMode) {
          await deleteColegioSB(id);
        } else {
          await deleteColegioFS(userId, id, Array.from(removedSemIds), removedAsigIds, removedNotaIds);
        }
      } catch (err) {
        setErrorBanner(isSupabaseMode ? formatSupabaseError(err) : formatFirebaseError(err));
        return;
      }
    }
    const remainingCols = colegios.filter((c) => c.id !== id);
    setColegios(remainingCols);
    setSemestres((prev) => prev.filter((s) => s.colegio_id !== id));
    setAsignaturas((prev) => prev.filter((a) => !removedSemIds.has(a.semestre_id)));
    if (selectedColegioId === id) {
      setSelectedColegioId(remainingCols[0]?.id ?? null);
    }
  };

  // CRUD Semestres
  const handleCreateSemestre = async (nombre: string, anio: number, activo: boolean) => {
    if (!selectedColegioId || !userId) return;
    if (isLocalMode) {
      const created = localStore.createSemestre(selectedColegioId, nombre, anio, activo);
      setSemestres((prev) => [...prev, created]);
      setVista({ tipo: 'semestre', semestreId: created.id });
      return;
    }
    try {
      const created = isSupabaseMode
        ? await createSemestreSB(userId, selectedColegioId, nombre, anio, activo)
        : await createSemestreFS(userId, selectedColegioId, nombre, anio, activo);
      setSemestres((prev) => [...prev, created]);
      setVista({ tipo: 'semestre', semestreId: created.id });
    } catch (err) {
      setErrorBanner(isSupabaseMode ? formatSupabaseError(err) : formatFirebaseError(err));
    }
  };

  const handleUpdateSemestre = async (
    id: string,
    nombre: string,
    anio: number,
    activo: boolean
  ) => {
    if (isLocalMode) {
      const updated = localStore.updateSemestre(id, nombre, anio, activo);
      if (updated) {
        setSemestres((prev) => prev.map((s) => (s.id === id ? updated : s)));
      }
      return;
    }
    try {
      if (isSupabaseMode) {
        const updated = await updateSemestreSB(id, nombre, anio, activo);
        setSemestres((prev) => prev.map((s) => (s.id === id ? updated : s)));
      } else {
        await updateSemestreFS(userId, id, nombre, anio, activo);
        setSemestres((prev) => prev.map((s) => (s.id === id ? { ...s, nombre, anio, activo } : s)));
      }
    } catch (err) {
      setErrorBanner(isSupabaseMode ? formatSupabaseError(err) : formatFirebaseError(err));
    }
  };

  const handleDeleteSemestre = async (id: string) => {
    const removedAsigs = asignaturas.filter((a) => a.semestre_id === id);
    const removedAsigIds = removedAsigs.map((a) => a.id);
    const removedNotaIds = removedAsigs.flatMap((a) => a.notas.map((n) => n.id));

    if (isLocalMode) {
      localStore.deleteSemestre(id);
    } else {
      try {
        if (isSupabaseMode) {
          await deleteSemestreSB(id);
        } else {
          await deleteSemestreFS(userId, id, removedAsigIds, removedNotaIds);
        }
      } catch (err) {
        setErrorBanner(isSupabaseMode ? formatSupabaseError(err) : formatFirebaseError(err));
        return;
      }
    }
    setSemestres((prev) => prev.filter((s) => s.id !== id));
    setAsignaturas((prev) => prev.filter((a) => a.semestre_id !== id));
  };

  // CRUD Asignaturas / Ramos
  const handleCreateAsignatura = async (
    nombre: string,
    esPonderada: boolean,
    creditos?: number
  ) => {
    if (!activeSemestre || !userId) return;
    if (isLocalMode) {
      const created: AsignaturaConNotas = {
        ...localStore.createAsignatura(activeSemestre.id, nombre, esPonderada),
        notas: [],
      };
      if (creditos && creditos > 0) {
        handleUpdateCreditos(created.id, creditos);
      }
      setAsignaturas((prev) => [...prev, created]);
      return;
    }
    try {
      const base = isSupabaseMode
        ? await createAsignaturaSB(userId, activeSemestre.id, nombre, esPonderada)
        : await createAsignaturaFS(userId, activeSemestre.id, nombre, esPonderada);
      const created: AsignaturaConNotas = { ...base, notas: [] };
      if (creditos && creditos > 0) {
        handleUpdateCreditos(created.id, creditos);
      }
      setAsignaturas((prev) => [...prev, created]);
    } catch (err) {
      setErrorBanner(isSupabaseMode ? formatSupabaseError(err) : formatFirebaseError(err));
    }
  };

  const handleUpdateAsignatura = async (id: string, nombre: string, esPonderada: boolean) => {
    if (isLocalMode) {
      const updated = localStore.updateAsignatura(id, nombre, esPonderada);
      if (updated) {
        setAsignaturas((prev) => prev.map((a) => (a.id === id ? { ...a, ...updated } : a)));
      }
      return;
    }
    try {
      if (isSupabaseMode) {
        const updated = await updateAsignaturaSB(id, nombre, esPonderada);
        setAsignaturas((prev) => prev.map((a) => (a.id === id ? { ...a, ...updated } : a)));
      } else {
        await updateAsignaturaFS(userId, id, nombre, esPonderada);
        setAsignaturas((prev) =>
          prev.map((a) => (a.id === id ? { ...a, nombre, es_ponderada: esPonderada } : a))
        );
      }
    } catch (err) {
      setErrorBanner(isSupabaseMode ? formatSupabaseError(err) : formatFirebaseError(err));
    }
  };

  const handleDeleteAsignatura = async (id: string) => {
    const target = asignaturas.find((a) => a.id === id);
    const notaIds = target ? target.notas.map((n) => n.id) : [];

    if (isLocalMode) {
      localStore.deleteAsignatura(id);
    } else {
      try {
        if (isSupabaseMode) {
          await deleteAsignaturaSB(id);
        } else {
          await deleteAsignaturaFS(userId, id, notaIds);
        }
      } catch (err) {
        setErrorBanner(isSupabaseMode ? formatSupabaseError(err) : formatFirebaseError(err));
        return;
      }
    }
    setAsignaturas((prev) => prev.filter((a) => a.id !== id));
  };

  // CRUD Notas
  const handleCreateNota = async (
    asignaturaId: string,
    payload: {
      titulo: string;
      valor: number;
      ponderacion: number;
      fecha: string | null;
    }
  ) => {
    if (!userId) return;
    if (isLocalMode) {
      const created = localStore.createNota(asignaturaId, payload);
      setAsignaturas((prev) =>
        prev.map((a) => (a.id === asignaturaId ? { ...a, notas: [...a.notas, created] } : a))
      );
      return;
    }
    const created = isSupabaseMode
      ? await createNotaSB(userId, asignaturaId, payload)
      : await createNotaFS(userId, asignaturaId, payload);
    setAsignaturas((prev) =>
      prev.map((a) => (a.id === asignaturaId ? { ...a, notas: [...a.notas, created] } : a))
    );
  };

  const handleUpdateNota = async (
    notaId: string,
    payload: {
      titulo: string;
      valor: number;
      ponderacion: number;
      fecha: string | null;
    }
  ) => {
    if (isLocalMode) {
      const updated = localStore.updateNota(notaId, payload);
      if (updated) {
        setAsignaturas((prev) =>
          prev.map((a) =>
            a.id === updated.asignatura_id
              ? { ...a, notas: a.notas.map((n) => (n.id === notaId ? updated : n)) }
              : a
          )
        );
      }
      return;
    }
    try {
      const updated = isSupabaseMode
        ? await updateNotaSB(notaId, payload)
        : await updateNotaFS(userId, notaId, payload);
      setAsignaturas((prev) =>
        prev.map((a) => ({
          ...a,
          notas: a.notas.map((n) => (n.id === notaId ? { ...n, ...updated } : n)),
        }))
      );
    } catch (err) {
      setErrorBanner(isSupabaseMode ? formatSupabaseError(err) : formatFirebaseError(err));
    }
  };

  const handleDeleteNota = async (notaId: string) => {
    if (isLocalMode) {
      localStore.deleteNota(notaId);
    } else {
      try {
        if (isSupabaseMode) {
          await deleteNotaSB(notaId);
        } else {
          await deleteNotaFS(userId, notaId);
        }
      } catch (err) {
        setErrorBanner(isSupabaseMode ? formatSupabaseError(err) : formatFirebaseError(err));
        return;
      }
    }
    setAsignaturas((prev) =>
      prev.map((a) => ({
        ...a,
        notas: a.notas.filter((n) => n.id !== notaId),
      }))
    );
  };

  // Cálculos en tiempo real
  const asignaturasSemestreActivo = useMemo(() => {
    if (!activeSemestre) return [];
    return asignaturas.filter((a) => a.semestre_id === activeSemestre.id);
  }, [asignaturas, activeSemestre]);

  const resultadosSemestrales = useMemo(() => {
    return asignaturasSemestreActivo.map((a) =>
      calcularPromedioAsignatura(
        a.notas,
        a.es_ponderada,
        a.id,
        a.nombre,
        modo === 'universitario' ? configRamos[a.id]?.creditos ?? 5 : undefined
      )
    );
  }, [asignaturasSemestreActivo, modo, configRamos]);

  const evaluacionSemestral = useMemo(
    () => evaluarDecreto67(resultadosSemestrales),
    [resultadosSemestrales]
  );

  const evaluacionUniSemestral = useMemo(
    () => evaluarUniversitario(resultadosSemestrales, configRamos),
    [resultadosSemestrales, configRamos]
  );

  const consolidadoAnual = useMemo(() => {
    if (vista?.tipo !== 'anual') return null;
    const semestresAnio = semestresDelColegio
      .filter((s) => s.anio === vista.anio)
      .sort((a, b) => (a.nombre ?? '').localeCompare(b.nombre ?? '', 'es'));
    const semMap = new Map(semestresAnio.map((s) => [s.id, s.nombre]));
    const items = asignaturas
      .filter((a) => semMap.has(a.semestre_id))
      .map((a) => ({
        semestreNombre: semMap.get(a.semestre_id) || 'Período',
        asignatura: a,
        creditos: configRamos[a.id]?.creditos ?? 5,
      }));
    const base = consolidarAnualDecreto67(items);
    const evalUni = evaluarUniversitario(base.asignaturasAnuales, configRamos);
    return { ...base, evaluacionUni: evalUni };
  }, [vista, semestresDelColegio, asignaturas, configRamos]);

  // Payload listo para Descargar y Compartir / QR
  const sharePayload = useMemo<SharedReportPayload | null>(() => {
    if (!selectedColegio || !vista) return null;

    if (vista.tipo === 'semestre' && activeSemestre) {
      const isUni = modo === 'universitario';
      return {
        v: 1,
        modo,
        institucion: selectedColegio.nombre,
        subInstitucion: selectedColegio.comuna,
        periodo: `${activeSemestre.nombre} · ${activeSemestre.anio}`,
        esAnual: false,
        estado: isUni ? evaluacionUniSemestral.estado : evaluacionSemestral.estado,
        explicacion: isUni ? evaluacionUniSemestral.explicacion : evaluacionSemestral.explicacion,
        promedioGeneral: isUni ? evaluacionUniSemestral.ppa : evaluacionSemestral.promedioGeneral,
        aprobadas: isUni ? evaluacionUniSemestral.ramosAprobados : evaluacionSemestral.aprobadasCount,
        evaluadas: isUni
          ? evaluacionUniSemestral.ramosEvaluados
          : evaluacionSemestral.asignaturasEvaluadas,
        reprobadas: isUni
          ? evaluacionUniSemestral.ramosReprobados
          : evaluacionSemestral.reprobadasCount,
        creditosAprobados: isUni ? evaluacionUniSemestral.creditosAprobados : undefined,
        creditosCursados: isUni ? evaluacionUniSemestral.creditosCursados : undefined,
        generadoEn: new Date().toISOString(),
        asignaturas: asignaturasSemestreActivo.map((a, idx) => {
          const r = resultadosSemestrales[idx];
          return {
            n: a.nombre,
            p: r?.promedio ?? null,
            ep: a.es_ponderada,
            ap: r?.aprobada ?? null,
            cr: isUni ? configRamos[a.id]?.creditos ?? 5 : undefined,
            ns: (a.notas || []).map((n) => ({
              t: n.titulo,
              v: Number(n.valor),
              p: n.ponderacion,
              f: n.fecha,
            })),
          };
        }),
      };
    }

    if (vista.tipo === 'anual' && consolidadoAnual) {
      const isUni = modo === 'universitario';
      return {
        v: 1,
        modo,
        institucion: selectedColegio.nombre,
        subInstitucion: selectedColegio.comuna,
        periodo: `Consolidado Anual ${vista.anio}`,
        esAnual: true,
        estado: isUni ? consolidadoAnual.evaluacionUni.estado : consolidadoAnual.evaluacion.estado,
        explicacion: isUni
          ? consolidadoAnual.evaluacionUni.explicacion
          : consolidadoAnual.evaluacion.explicacion,
        promedioGeneral: isUni
          ? consolidadoAnual.evaluacionUni.ppa
          : consolidadoAnual.evaluacion.promedioGeneral,
        aprobadas: isUni
          ? consolidadoAnual.evaluacionUni.ramosAprobados
          : consolidadoAnual.evaluacion.aprobadasCount,
        evaluadas: isUni
          ? consolidadoAnual.evaluacionUni.ramosEvaluados
          : consolidadoAnual.evaluacion.asignaturasEvaluadas,
        reprobadas: isUni
          ? consolidadoAnual.evaluacionUni.ramosReprobados
          : consolidadoAnual.evaluacion.reprobadasCount,
        creditosAprobados: isUni ? consolidadoAnual.evaluacionUni.creditosAprobados : undefined,
        creditosCursados: isUni ? consolidadoAnual.evaluacionUni.creditosCursados : undefined,
        generadoEn: new Date().toISOString(),
        asignaturas: consolidadoAnual.asignaturasAnuales.map((a) => ({
          n: a.nombre,
          p: a.promedio,
          ep: false,
          ap: a.aprobada,
          cr: isUni ? a.creditos ?? 5 : undefined,
          ns: [],
        })),
      };
    }

    return null;
  }, [
    selectedColegio,
    vista,
    activeSemestre,
    modo,
    evaluacionSemestral,
    evaluacionUniSemestral,
    asignaturasSemestreActivo,
    resultadosSemestrales,
    configRamos,
    consolidadoAnual,
  ]);

  const handleSignOut = async () => {
    if (isLocalMode) {
      onExitLocalMode?.();
      return;
    }
    try {
      if (isSupabaseMode) {
        await supabase.auth.signOut();
      } else {
        await signOut(auth);
      }
    } catch (err) {
      setErrorBanner(isSupabaseMode ? formatSupabaseError(err) : formatFirebaseError(err));
    }
  };

  const displayUserLabel = isLocalMode
    ? 'Modo local'
    : profile?.nombre_completo || profile?.email || userEmail || 'Usuario';
  const isUni = modo === 'universitario';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white no-print">
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:gap-8 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Abrir menú"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              decreto67
            </span>
          </div>

          <div className="hidden min-w-0 flex-1 items-center gap-2 text-xs text-slate-500 sm:flex">
            {selectedColegio && (
              <>
                <span className="truncate font-medium text-slate-700">{selectedColegio.nombre}</span>
                {activeSemestre && (
                  <>
                    <span aria-hidden="true">/</span>
                    <span className="whitespace-nowrap">
                      {activeSemestre.nombre} ({activeSemestre.anio})
                    </span>
                  </>
                )}
                {vista?.tipo === 'anual' && (
                  <>
                    <span aria-hidden="true">/</span>
                    <span className="whitespace-nowrap">Consolidado Anual {vista.anio}</span>
                  </>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="hidden max-w-[220px] truncate text-xs font-medium text-slate-500 md:inline">
              {isLocalMode && !onExitLocalMode ? 'Guardado en este navegador' : displayUserLabel}
            </span>
            <PWAInstallButton compact />
            {(!isLocalMode || onExitLocalMode) && (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                Salir
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        <SidebarNav
          modo={modo}
          colegios={colegios}
          selectedColegioId={selectedColegioId}
          onSelectColegio={setSelectedColegioId}
          onCreateColegio={handleCreateColegio}
          onUpdateColegio={handleUpdateColegio}
          onDeleteColegio={handleDeleteColegio}
          semestres={semestresDelColegio}
          vista={vista}
          onSelectVista={setVista}
          onCreateSemestre={handleCreateSemestre}
          onUpdateSemestre={handleUpdateSemestre}
          onDeleteSemestre={handleDeleteSemestre}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-5xl space-y-5 sm:space-y-6">
            {/* Barra de herramientas del espacio de trabajo (modo + descargar + compartir) */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between no-print">
              <div
                className="flex w-full items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 sm:w-auto"
                role="tablist"
                aria-label="Modalidad académica"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={modo === 'escolar'}
                  onClick={() => handleChangeModo('escolar')}
                  className={`min-h-[36px] flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap sm:flex-none ${
                    modo === 'escolar'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  Escolar (Decreto 67)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={modo === 'universitario'}
                  onClick={() => handleChangeModo('universitario')}
                  className={`min-h-[36px] flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap sm:flex-none ${
                    modo === 'universitario'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  Universitario
                </button>
              </div>

              <div className="flex items-center justify-end gap-2">
                <DownloadMenu payload={sharePayload} />
                <button
                  type="button"
                  onClick={() => setShowShareModal(true)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Compartir y QR
                </button>
              </div>
            </div>

            {errorBanner && (
              <div className="flex items-center justify-between gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-800 no-print">
                <span className="break-words">{errorBanner}</span>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="shrink-0 text-xs font-medium underline"
                >
                  Cerrar
                </button>
              </div>
            )}

            {loadingInitial ? (
              <div className="space-y-4">
                <div className="h-40 animate-pulse rounded-lg border border-slate-200 bg-white" />
                <div className="h-64 animate-pulse rounded-lg border border-slate-200 bg-white" />
              </div>
            ) : !selectedColegio ? (
              <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
                <h2 className="text-lg font-semibold text-slate-900">
                  {isUni
                    ? 'Comienza registrando tu universidad o instituto'
                    : 'Comienza registrando tu colegio'}
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
                  {isUni
                    ? 'Abre el menú académico para agregar tu institución, semestres, ramos y créditos SCT.'
                    : 'Abre el menú académico para agregar tu colegio, semestres y asignaturas según el Decreto 67.'}
                </p>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 lg:hidden"
                >
                  <Menu className="h-4 w-4" />
                  Abrir menú académico
                </button>
              </div>
            ) : !vista ? (
              <div className="rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
                <h2 className="text-lg font-semibold text-slate-900">
                  Agrega un semestre en {selectedColegio.nombre}
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
                  Crea tu Semestre 1 o Semestre 2 en el menú académico para comenzar a ingresar{' '}
                  {isUni ? 'ramos y notas.' : 'asignaturas y notas.'}
                </p>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-md bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 lg:hidden"
                >
                  <Menu className="h-4 w-4" />
                  Abrir menú académico
                </button>
              </div>
            ) : vista.tipo === 'semestre' && activeSemestre ? (
              <>
                {isUni ? (
                  <UniversitySummaryPanel
                    resultado={evaluacionUniSemestral}
                    contextoTitulo={selectedColegio.nombre}
                    contextoSubtitulo={`${activeSemestre.nombre} · ${activeSemestre.anio}`}
                  />
                ) : (
                  <Decreto67Panel
                    resultado={evaluacionSemestral}
                    contextoTitulo={selectedColegio.nombre}
                    contextoSubtitulo={`${activeSemestre.nombre} · ${activeSemestre.anio}`}
                  />
                )}
                <AsignaturaList
                  modo={modo}
                  asignaturas={asignaturasSemestreActivo}
                  configRamos={configRamos}
                  onUpdateCreditos={handleUpdateCreditos}
                  semestreNombre={`${activeSemestre.nombre} (${activeSemestre.anio})`}
                  onCreateAsignatura={handleCreateAsignatura}
                  onUpdateAsignatura={handleUpdateAsignatura}
                  onDeleteAsignatura={handleDeleteAsignatura}
                  onCreateNota={handleCreateNota}
                  onUpdateNota={handleUpdateNota}
                  onDeleteNota={handleDeleteNota}
                />
              </>
            ) : vista.tipo === 'anual' && consolidadoAnual ? (
              <>
                {isUni ? (
                  <UniversitySummaryPanel
                    resultado={consolidadoAnual.evaluacionUni}
                    contextoTitulo={selectedColegio.nombre}
                    contextoSubtitulo={`Resumen Anual ${vista.anio}`}
                  />
                ) : (
                  <Decreto67Panel
                    resultado={consolidadoAnual.evaluacion}
                    contextoTitulo={selectedColegio.nombre}
                    contextoSubtitulo={`Promoción Anual ${vista.anio}`}
                  />
                )}
                <AnnualSummaryTable
                  anio={vista.anio}
                  modo={modo}
                  asignaturasAnuales={consolidadoAnual.asignaturasAnuales}
                />
              </>
            ) : null}
          </div>
        </main>
      </div>

      <ShareModal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        payload={sharePayload}
      />
    </div>
  );
}
