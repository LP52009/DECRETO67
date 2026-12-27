export type ModoAcademico = 'escolar' | 'universitario';

export interface Profile {
  id: string;
  nombre_completo: string | null;
  email: string | null;
}

export interface Colegio {
  id: string;
  user_id: string;
  nombre: string;
  comuna: string | null;
}

export interface Semestre {
  id: string;
  user_id: string;
  colegio_id: string;
  nombre: string;
  anio: number;
  activo: boolean;
}

export interface Asignatura {
  id: string;
  user_id: string;
  semestre_id: string;
  nombre: string;
  es_ponderada: boolean;
}

export interface Nota {
  id: string;
  user_id: string;
  asignatura_id: string;
  titulo: string;
  valor: number;
  ponderacion: number;
  fecha: string | null;
}

export interface AsignaturaConNotas extends Asignatura {
  notas: Nota[];
}

export interface ConfigRamoUniversitario {
  creditos: number;
  notaEximicion: number;
}

export interface SharedNotaSnapshot {
  t: string;
  v: number;
  p: number;
  f: string | null;
}

export interface SharedAsignaturaSnapshot {
  n: string;
  p: number | null;
  ep: boolean;
  ap: boolean | null;
  cr?: number;
  ns: SharedNotaSnapshot[];
}

export interface SharedReportPayload {
  v: 1;
  modo: ModoAcademico;
  institucion: string;
  subInstitucion: string | null;
  periodo: string;
  esAnual: boolean;
  estado: string;
  explicacion: string;
  promedioGeneral: number | null;
  aprobadas: number;
  evaluadas: number;
  reprobadas: number;
  creditosAprobados?: number;
  creditosCursados?: number;
  generadoEn: string;
  asignaturas: SharedAsignaturaSnapshot[];
}
