import type { Asignatura, Colegio, Nota, Profile, Semestre } from '../types/academic';
import { formatSupabaseError, supabase } from './supabaseClient';

export async function loadSupabaseWorkspace(
  userId: string,
  userEmail: string,
  userFullName: string
): Promise<{
  profile: Profile | null;
  profileError: string | null;
  colegios: Colegio[];
  semestres: Semestre[];
  asignaturas: Asignatura[];
  notas: Nota[];
}> {
  const [profRes, colRes, semRes, asigRes, notasRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, nombre_completo, email')
      .eq('id', userId)
      .maybeSingle(),
    supabase.from('colegios').select('*').order('nombre', { ascending: true }),
    supabase
      .from('semestres')
      .select('*')
      .order('anio', { ascending: false })
      .order('nombre', { ascending: true }),
    supabase.from('asignaturas').select('*').order('nombre', { ascending: true }),
    supabase
      .from('notas')
      .select('*')
      .order('fecha', { ascending: true, nullsFirst: false })
      .order('id', { ascending: true }),
  ]);

  if (colRes?.error) throw colRes.error;
  if (semRes?.error) throw semRes.error;
  if (asigRes?.error) throw asigRes.error;
  if (notasRes?.error) throw notasRes.error;

  let profile: Profile | null = null;
  let profileError: string | null = null;

  if (profRes?.error) {
    profileError = `profiles (${formatSupabaseError(profRes.error)})`;
  } else if (profRes?.data) {
    profile = profRes.data as Profile;
  } else {
    const defaultName = userFullName || userEmail.split('@')[0] || 'Estudiante';
    const { data: upsertedProfile, error: upsertError } = await supabase
      .from('profiles')
      .upsert(
        {
          id: userId,
          nombre_completo: defaultName,
          email: userEmail,
        },
        { onConflict: 'id' }
      )
      .select('id, nombre_completo, email')
      .maybeSingle();
    if (upsertError) {
      profileError = `profiles (${formatSupabaseError(upsertError)})`;
    } else if (upsertedProfile) {
      profile = upsertedProfile as Profile;
    }
  }

  return {
    profile,
    profileError,
    colegios: Array.isArray(colRes?.data) ? (colRes.data as Colegio[]) : [],
    semestres: Array.isArray(semRes?.data) ? (semRes.data as Semestre[]) : [],
    asignaturas: Array.isArray(asigRes?.data) ? (asigRes.data as Asignatura[]) : [],
    notas: Array.isArray(notasRes?.data) ? (notasRes.data as Nota[]) : [],
  };
}

export async function createColegioSB(
  userId: string,
  nombre: string,
  comuna: string
): Promise<Colegio> {
  const { data, error } = await supabase
    .from('colegios')
    .insert({ user_id: userId, nombre, comuna: comuna || null })
    .select()
    .single();
  if (error) throw error;
  return data as Colegio;
}

export async function updateColegioSB(
  id: string,
  nombre: string,
  comuna: string
): Promise<Colegio> {
  const { data, error } = await supabase
    .from('colegios')
    .update({ nombre, comuna: comuna || null })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as Colegio;
}

export async function deleteColegioSB(id: string): Promise<void> {
  const { error } = await supabase.from('colegios').delete().eq('id', id);
  if (error) throw error;
}

export async function createSemestreSB(
  userId: string,
  colegioId: string,
  nombre: string,
  anio: number,
  activo: boolean
): Promise<Semestre> {
  const { data, error } = await supabase
    .from('semestres')
    .insert({ user_id: userId, colegio_id: colegioId, nombre, anio, activo })
    .select()
    .single();
  if (error) throw error;
  return data as Semestre;
}

export async function updateSemestreSB(
  id: string,
  nombre: string,
  anio: number,
  activo: boolean
): Promise<Semestre> {
  const { data, error } = await supabase
    .from('semestres')
    .update({ nombre, anio, activo })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as Semestre;
}

export async function deleteSemestreSB(id: string): Promise<void> {
  const { error } = await supabase.from('semestres').delete().eq('id', id);
  if (error) throw error;
}

export async function createAsignaturaSB(
  userId: string,
  semestreId: string,
  nombre: string,
  esPonderada: boolean
): Promise<Asignatura> {
  const { data, error } = await supabase
    .from('asignaturas')
    .insert({ user_id: userId, semestre_id: semestreId, nombre, es_ponderada: esPonderada })
    .select()
    .single();
  if (error) throw error;
  return data as Asignatura;
}

export async function updateAsignaturaSB(
  id: string,
  nombre: string,
  esPonderada: boolean
): Promise<Asignatura> {
  const { data, error } = await supabase
    .from('asignaturas')
    .update({ nombre, es_ponderada: esPonderada })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as Asignatura;
}

export async function deleteAsignaturaSB(id: string): Promise<void> {
  const { error } = await supabase.from('asignaturas').delete().eq('id', id);
  if (error) throw error;
}

export async function createNotaSB(
  userId: string,
  asignaturaId: string,
  payload: {
    titulo: string;
    valor: number;
    ponderacion: number;
    fecha: string | null;
  }
): Promise<Nota> {
  const { data, error } = await supabase
    .from('notas')
    .insert({
      user_id: userId,
      asignatura_id: asignaturaId,
      titulo: payload.titulo,
      valor: payload.valor,
      ponderacion: payload.ponderacion,
      fecha: payload.fecha,
    })
    .select()
    .single();
  if (error) throw error;
  return data as Nota;
}

export async function updateNotaSB(
  notaId: string,
  payload: {
    titulo: string;
    valor: number;
    ponderacion: number;
    fecha: string | null;
  }
): Promise<Nota> {
  const { data, error } = await supabase
    .from('notas')
    .update({
      titulo: payload.titulo,
      valor: payload.valor,
      ponderacion: payload.ponderacion,
      fecha: payload.fecha,
    })
    .eq('id', notaId)
    .select()
    .single();
  if (error) throw error;
  return data as Nota;
}

export async function deleteNotaSB(notaId: string): Promise<void> {
  const { error } = await supabase.from('notas').delete().eq('id', notaId);
  if (error) throw error;
}
