import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { Asignatura, Colegio, Nota, Profile, Semestre } from '../types/academic';
import { db, handleFirestoreError, OperationType } from './firebaseClient';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function clampOptionalString(value: string, maxLen: number): string | null {
  const cleaned = value.trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}

function sanitizeFecha(fecha: string | null): string | null {
  if (!fecha) return null;
  const trimmed = fecha.trim().slice(0, 20);
  return DATE_REGEX.test(trimmed) ? trimmed : null;
}

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export async function ensureUserProfile(user: User): Promise<Profile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        id: String(data.id ?? user.uid),
        nombre_completo:
          typeof data.nombre_completo === 'string' ? data.nombre_completo : user.displayName,
        email: typeof data.email === 'string' ? data.email : user.email,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const email = (user.email ?? '').trim().slice(0, 254);
  const displayName = user.displayName
    ? clampString(user.displayName, 120)
    : clampString(email.split('@')[0] || 'Estudiante', 120);

  try {
    await setDoc(ref, {
      id: user.uid,
      email,
      nombre_completo: displayName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: user.uid,
    nombre_completo: displayName,
    email,
  };
}

export async function loadFirestoreWorkspace(uid: string): Promise<{
  colegios: Colegio[];
  semestres: Semestre[];
  asignaturas: Asignatura[];
  notas: Nota[];
}> {
  const colPath = `users/${uid}/colegios`;
  const semPath = `users/${uid}/semestres`;
  const asigPath = `users/${uid}/asignaturas`;
  const notasPath = `users/${uid}/notas`;

  const [colSnap, semSnap, asigSnap, notasSnap] = await Promise.all([
    getDocs(query(collection(db, colPath), where('user_id', '==', uid), limit(100))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, colPath)
    ),
    getDocs(query(collection(db, semPath), where('user_id', '==', uid), limit(200))).catch((err) =>
      handleFirestoreError(err, OperationType.LIST, semPath)
    ),
    getDocs(query(collection(db, asigPath), where('user_id', '==', uid), limit(500))).catch(
      (err) => handleFirestoreError(err, OperationType.LIST, asigPath)
    ),
    getDocs(query(collection(db, notasPath), where('user_id', '==', uid), limit(2000))).catch(
      (err) => handleFirestoreError(err, OperationType.LIST, notasPath)
    ),
  ]);

  const colegios: Colegio[] = colSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        user_id: String(data.user_id ?? uid),
        nombre: String(data.nombre ?? ''),
        comuna: typeof data.comuna === 'string' ? data.comuna : null,
      };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  const semestres: Semestre[] = semSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        user_id: String(data.user_id ?? uid),
        colegio_id: String(data.colegio_id ?? ''),
        nombre: String(data.nombre ?? ''),
        anio: Number(data.anio ?? new Date().getFullYear()),
        activo: Boolean(data.activo),
      };
    })
    .sort((a, b) => b.anio - a.anio || a.nombre.localeCompare(b.nombre, 'es'));

  const asignaturas: Asignatura[] = asigSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        user_id: String(data.user_id ?? uid),
        semestre_id: String(data.semestre_id ?? ''),
        nombre: String(data.nombre ?? ''),
        es_ponderada: Boolean(data.es_ponderada),
      };
    })
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

  const notas: Nota[] = notasSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        id: d.id,
        user_id: String(data.user_id ?? uid),
        asignatura_id: String(data.asignatura_id ?? ''),
        titulo: String(data.titulo ?? ''),
        valor: Number(data.valor ?? 4.0),
        ponderacion: Number(data.ponderacion ?? 100),
        fecha: typeof data.fecha === 'string' ? data.fecha : null,
      };
    })
    .sort((a, b) => {
      if (a.fecha && b.fecha) return a.fecha.localeCompare(b.fecha);
      if (a.fecha) return -1;
      if (b.fecha) return 1;
      return a.id.localeCompare(b.id);
    });

  return { colegios, semestres, asignaturas, notas };
}

export async function createColegioFS(
  uid: string,
  nombre: string,
  comuna: string
): Promise<Colegio> {
  const cleanNombre = clampString(nombre, 120);
  const cleanComuna = clampOptionalString(comuna, 120);
  const ref = doc(collection(db, `users/${uid}/colegios`));
  const path = `users/${uid}/colegios/${ref.id}`;
  try {
    await setDoc(ref, {
      user_id: uid,
      nombre: cleanNombre,
      comuna: cleanComuna,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return { id: ref.id, user_id: uid, nombre: cleanNombre, comuna: cleanComuna };
}

export async function updateColegioFS(
  uid: string,
  id: string,
  nombre: string,
  comuna: string
): Promise<Colegio> {
  const cleanNombre = clampString(nombre, 120);
  const cleanComuna = clampOptionalString(comuna, 120);
  const path = `users/${uid}/colegios/${id}`;
  try {
    await updateDoc(doc(db, path), {
      nombre: cleanNombre,
      comuna: cleanComuna,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return { id, user_id: uid, nombre: cleanNombre, comuna: cleanComuna };
}

export async function deleteColegioFS(
  uid: string,
  colegioId: string,
  semestreIds: string[],
  asignaturaIds: string[],
  notaIds: string[]
): Promise<void> {
  const path = `users/${uid}/colegios/${colegioId}`;
  try {
    const batch = writeBatch(db);
    for (const nId of notaIds.slice(0, 200)) {
      batch.delete(doc(db, `users/${uid}/notas/${nId}`));
    }
    for (const aId of asignaturaIds.slice(0, 150)) {
      batch.delete(doc(db, `users/${uid}/asignaturas/${aId}`));
    }
    for (const sId of semestreIds.slice(0, 100)) {
      batch.delete(doc(db, `users/${uid}/semestres/${sId}`));
    }
    batch.delete(doc(db, path));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSemestreFS(
  uid: string,
  colegioId: string,
  nombre: string,
  anio: number,
  activo: boolean
): Promise<Semestre> {
  const cleanNombre = clampString(nombre, 100);
  const cleanAnio = Math.round(clampNumber(anio, 2000, 2100));
  const ref = doc(collection(db, `users/${uid}/semestres`));
  const path = `users/${uid}/semestres/${ref.id}`;
  try {
    await setDoc(ref, {
      user_id: uid,
      colegio_id: colegioId,
      nombre: cleanNombre,
      anio: cleanAnio,
      activo: Boolean(activo),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return {
    id: ref.id,
    user_id: uid,
    colegio_id: colegioId,
    nombre: cleanNombre,
    anio: cleanAnio,
    activo: Boolean(activo),
  };
}

export async function updateSemestreFS(
  uid: string,
  id: string,
  nombre: string,
  anio: number,
  activo: boolean
): Promise<void> {
  const cleanNombre = clampString(nombre, 100);
  const cleanAnio = Math.round(clampNumber(anio, 2000, 2100));
  const path = `users/${uid}/semestres/${id}`;
  try {
    await updateDoc(doc(db, path), {
      nombre: cleanNombre,
      anio: cleanAnio,
      activo: Boolean(activo),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSemestreFS(
  uid: string,
  semestreId: string,
  asignaturaIds: string[],
  notaIds: string[]
): Promise<void> {
  const path = `users/${uid}/semestres/${semestreId}`;
  try {
    const batch = writeBatch(db);
    for (const nId of notaIds.slice(0, 250)) {
      batch.delete(doc(db, `users/${uid}/notas/${nId}`));
    }
    for (const aId of asignaturaIds.slice(0, 150)) {
      batch.delete(doc(db, `users/${uid}/asignaturas/${aId}`));
    }
    batch.delete(doc(db, path));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createAsignaturaFS(
  uid: string,
  semestreId: string,
  nombre: string,
  esPonderada: boolean
): Promise<Asignatura> {
  const cleanNombre = clampString(nombre, 120);
  const ref = doc(collection(db, `users/${uid}/asignaturas`));
  const path = `users/${uid}/asignaturas/${ref.id}`;
  try {
    await setDoc(ref, {
      user_id: uid,
      semestre_id: semestreId,
      nombre: cleanNombre,
      es_ponderada: Boolean(esPonderada),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return {
    id: ref.id,
    user_id: uid,
    semestre_id: semestreId,
    nombre: cleanNombre,
    es_ponderada: Boolean(esPonderada),
  };
}

export async function updateAsignaturaFS(
  uid: string,
  id: string,
  nombre: string,
  esPonderada: boolean
): Promise<void> {
  const cleanNombre = clampString(nombre, 120);
  const path = `users/${uid}/asignaturas/${id}`;
  try {
    await updateDoc(doc(db, path), {
      nombre: cleanNombre,
      es_ponderada: Boolean(esPonderada),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAsignaturaFS(
  uid: string,
  asignaturaId: string,
  notaIds: string[]
): Promise<void> {
  const path = `users/${uid}/asignaturas/${asignaturaId}`;
  try {
    const batch = writeBatch(db);
    for (const nId of notaIds.slice(0, 400)) {
      batch.delete(doc(db, `users/${uid}/notas/${nId}`));
    }
    batch.delete(doc(db, path));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createNotaFS(
  uid: string,
  asignaturaId: string,
  payload: {
    titulo: string;
    valor: number;
    ponderacion: number;
    fecha: string | null;
  }
): Promise<Nota> {
  const cleanTitulo = clampString(payload.titulo, 120);
  const cleanValor = Number(clampNumber(payload.valor, 1.0, 7.0).toFixed(1));
  const cleanPond = Math.round(clampNumber(payload.ponderacion, 1, 100));
  const cleanFecha = sanitizeFecha(payload.fecha);

  const ref = doc(collection(db, `users/${uid}/notas`));
  const path = `users/${uid}/notas/${ref.id}`;
  try {
    await setDoc(ref, {
      user_id: uid,
      asignatura_id: asignaturaId,
      titulo: cleanTitulo,
      valor: cleanValor,
      ponderacion: cleanPond,
      fecha: cleanFecha,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
  return {
    id: ref.id,
    user_id: uid,
    asignatura_id: asignaturaId,
    titulo: cleanTitulo,
    valor: cleanValor,
    ponderacion: cleanPond,
    fecha: cleanFecha,
  };
}

export async function updateNotaFS(
  uid: string,
  notaId: string,
  payload: {
    titulo: string;
    valor: number;
    ponderacion: number;
    fecha: string | null;
  }
): Promise<{ titulo: string; valor: number; ponderacion: number; fecha: string | null }> {
  const cleanTitulo = clampString(payload.titulo, 120);
  const cleanValor = Number(clampNumber(payload.valor, 1.0, 7.0).toFixed(1));
  const cleanPond = Math.round(clampNumber(payload.ponderacion, 1, 100));
  const cleanFecha = sanitizeFecha(payload.fecha);

  const path = `users/${uid}/notas/${notaId}`;
  try {
    await updateDoc(doc(db, path), {
      titulo: cleanTitulo,
      valor: cleanValor,
      ponderacion: cleanPond,
      fecha: cleanFecha,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return {
    titulo: cleanTitulo,
    valor: cleanValor,
    ponderacion: cleanPond,
    fecha: cleanFecha,
  };
}

export async function deleteNotaFS(uid: string, notaId: string): Promise<void> {
  const path = `users/${uid}/notas/${notaId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
