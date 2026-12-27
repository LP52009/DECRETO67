import type { Asignatura, Colegio, Nota, Profile, Semestre } from '../types/academic';

export const LOCAL_USER_ID = 'local-user';
const LOCAL_MODE_FLAG_KEY = 'decreto67_local_mode';
const LOCAL_DATA_KEY = 'decreto67_local_data_v1';

interface LocalData {
  profile: Profile;
  colegios: Colegio[];
  semestres: Semestre[];
  asignaturas: Asignatura[];
  notas: Nota[];
}

function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function createEmptyData(): LocalData {
  return {
    profile: {
      id: LOCAL_USER_ID,
      nombre_completo: 'Modo local',
      email: null,
    },
    colegios: [],
    semestres: [],
    asignaturas: [],
    notas: [],
  };
}

export function isLocalModeEnabled(): boolean {
  try {
    return localStorage.getItem(LOCAL_MODE_FLAG_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setLocalModeEnabled(enabled: boolean): void {
  try {
    if (enabled) {
      localStorage.setItem(LOCAL_MODE_FLAG_KEY, 'true');
    } else {
      localStorage.removeItem(LOCAL_MODE_FLAG_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function readData(): LocalData {
  try {
    const raw = localStorage.getItem(LOCAL_DATA_KEY);
    if (!raw) return createEmptyData();
    const parsed = JSON.parse(raw) as Partial<LocalData>;
    return {
      profile: parsed.profile ?? createEmptyData().profile,
      colegios: Array.isArray(parsed.colegios) ? parsed.colegios : [],
      semestres: Array.isArray(parsed.semestres) ? parsed.semestres : [],
      asignaturas: Array.isArray(parsed.asignaturas) ? parsed.asignaturas : [],
      notas: Array.isArray(parsed.notas) ? parsed.notas : [],
    };
  } catch {
    return createEmptyData();
  }
}

function writeData(data: LocalData): void {
  try {
    localStorage.setItem(LOCAL_DATA_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

export const localStore = {
  loadWorkspace(): LocalData {
    return readData();
  },

  createColegio(nombre: string, comuna: string): Colegio {
    const data = readData();
    const created: Colegio = {
      id: generateId(),
      user_id: LOCAL_USER_ID,
      nombre,
      comuna: comuna || null,
    };
    data.colegios.push(created);
    writeData(data);
    return created;
  },

  updateColegio(id: string, nombre: string, comuna: string): Colegio | null {
    const data = readData();
    const idx = data.colegios.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const updated: Colegio = { ...data.colegios[idx], nombre, comuna: comuna || null };
    data.colegios[idx] = updated;
    writeData(data);
    return updated;
  },

  deleteColegio(id: string): void {
    const data = readData();
    const removedSemIds = new Set(
      data.semestres.filter((s) => s.colegio_id === id).map((s) => s.id)
    );
    const removedAsigIds = new Set(
      data.asignaturas.filter((a) => removedSemIds.has(a.semestre_id)).map((a) => a.id)
    );
    data.colegios = data.colegios.filter((c) => c.id !== id);
    data.semestres = data.semestres.filter((s) => s.colegio_id !== id);
    data.asignaturas = data.asignaturas.filter((a) => !removedSemIds.has(a.semestre_id));
    data.notas = data.notas.filter((n) => !removedAsigIds.has(n.asignatura_id));
    writeData(data);
  },

  createSemestre(colegioId: string, nombre: string, anio: number, activo: boolean): Semestre {
    const data = readData();
    const created: Semestre = {
      id: generateId(),
      user_id: LOCAL_USER_ID,
      colegio_id: colegioId,
      nombre,
      anio,
      activo,
    };
    data.semestres.push(created);
    writeData(data);
    return created;
  },

  updateSemestre(id: string, nombre: string, anio: number, activo: boolean): Semestre | null {
    const data = readData();
    const idx = data.semestres.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    const updated: Semestre = { ...data.semestres[idx], nombre, anio, activo };
    data.semestres[idx] = updated;
    writeData(data);
    return updated;
  },

  deleteSemestre(id: string): void {
    const data = readData();
    const removedAsigIds = new Set(
      data.asignaturas.filter((a) => a.semestre_id === id).map((a) => a.id)
    );
    data.semestres = data.semestres.filter((s) => s.id !== id);
    data.asignaturas = data.asignaturas.filter((a) => a.semestre_id !== id);
    data.notas = data.notas.filter((n) => !removedAsigIds.has(n.asignatura_id));
    writeData(data);
  },

  createAsignatura(semestreId: string, nombre: string, esPonderada: boolean): Asignatura {
    const data = readData();
    const created: Asignatura = {
      id: generateId(),
      user_id: LOCAL_USER_ID,
      semestre_id: semestreId,
      nombre,
      es_ponderada: esPonderada,
    };
    data.asignaturas.push(created);
    writeData(data);
    return created;
  },

  updateAsignatura(id: string, nombre: string, esPonderada: boolean): Asignatura | null {
    const data = readData();
    const idx = data.asignaturas.findIndex((a) => a.id === id);
    if (idx === -1) return null;
    const updated: Asignatura = { ...data.asignaturas[idx], nombre, es_ponderada: esPonderada };
    data.asignaturas[idx] = updated;
    writeData(data);
    return updated;
  },

  deleteAsignatura(id: string): void {
    const data = readData();
    data.asignaturas = data.asignaturas.filter((a) => a.id !== id);
    data.notas = data.notas.filter((n) => n.asignatura_id !== id);
    writeData(data);
  },

  createNota(
    asignaturaId: string,
    payload: { titulo: string; valor: number; ponderacion: number; fecha: string | null }
  ): Nota {
    const data = readData();
    const created: Nota = {
      id: generateId(),
      user_id: LOCAL_USER_ID,
      asignatura_id: asignaturaId,
      titulo: payload.titulo,
      valor: payload.valor,
      ponderacion: payload.ponderacion,
      fecha: payload.fecha,
    };
    data.notas.push(created);
    writeData(data);
    return created;
  },

  updateNota(
    notaId: string,
    payload: { titulo: string; valor: number; ponderacion: number; fecha: string | null }
  ): Nota | null {
    const data = readData();
    const idx = data.notas.findIndex((n) => n.id === notaId);
    if (idx === -1) return null;
    const updated: Nota = { ...data.notas[idx], ...payload };
    data.notas[idx] = updated;
    writeData(data);
    return updated;
  },

  deleteNota(notaId: string): void {
    const data = readData();
    data.notas = data.notas.filter((n) => n.id !== notaId);
    writeData(data);
  },
};
