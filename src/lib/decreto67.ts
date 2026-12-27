import type { AsignaturaConNotas, ConfigRamoUniversitario, Nota } from '../types/academic';

export const NOTA_MINIMA = 1.0;
export const NOTA_MAXIMA = 7.0;
export const NOTA_APROBACION = 4.0;

export type CodigoEstadoDecreto67 =
  | 'APROBADO_DIRECTO'
  | 'PROMOVIDO_ART10_1'
  | 'PROMOVIDO_ART10_2'
  | 'EN_RIESGO_ART11'
  | 'SIN_DATOS';

export interface ResultadoAsignatura {
  id: string;
  nombre: string;
  esPonderada: boolean;
  promedioExacto: number | null;
  promedio: number | null;
  aprobada: boolean | null;
  cantidadNotas: number;
  porcentajeEvaluado: number;
  creditos?: number;
  detalleSemestres?: { semestreNombre: string; promedio: number }[];
}

export interface ResultadoDecreto67 {
  codigo: CodigoEstadoDecreto67;
  estado: string;
  promovido: boolean | null;
  reglaAplicada: 'regla_1' | 'regla_2' | 'regla_3' | 'ninguna' | null;
  promedioGeneral: number | null;
  totalAsignaturas: number;
  asignaturasEvaluadas: number;
  aprobadasCount: number;
  reprobadasCount: number;
  asignaturasReprobadas: ResultadoAsignatura[];
  explicacion: string;
  notaMinimaRequerida: number;
}

export interface ResultadoUniversitario {
  estado: string;
  codigo: 'APROBADO' | 'PARCIAL' | 'RIESGO' | 'SIN_DATOS';
  ppa: number | null;
  promedioSimple: number | null;
  totalRamos: number;
  ramosEvaluados: number;
  ramosAprobados: number;
  ramosReprobados: number;
  creditosCursados: number;
  creditosAprobados: number;
  creditosReprobados: number;
  explicacion: string;
}

export interface ResultadoNotaNecesaria {
  notaRequerida: number;
  alcanzable: boolean;
  yaAlcanzada: boolean;
  mensaje: string;
}

/**
 * Redondeo oficial chileno a 1 decimal (half-up).
 * Ejemplos:
 * - 3.95 -> 4.0
 * - 3.94 -> 3.9
 * - 4.45 -> 4.5
 */
export function redondearNotaChilena(valor: number): number {
  if (!Number.isFinite(valor)) return NOTA_MINIMA;
  const normalizado = Math.round(valor * 1_000_000) / 100_000;
  const redondeado = Math.round(normalizado) / 10;
  return Math.min(NOTA_MAXIMA, Math.max(NOTA_MINIMA, Number(redondeado.toFixed(1))));
}

/**
 * Formatea una nota o promedio con exactamente 1 decimal (ej. 4 -> "4.0").
 */
export function formatearNota(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return '—';
  return valor.toFixed(1);
}

/**
 * Valida que una nota esté dentro de la escala chilena 1.0 - 7.0.
 */
export function validarNotaChilena(valor: number): boolean {
  return Number.isFinite(valor) && valor >= NOTA_MINIMA && valor <= NOTA_MAXIMA;
}

/**
 * Calcula el promedio de una asignatura/ramo soportando notas de igual peso o ponderadas en %.
 */
export function calcularPromedioAsignatura(
  notas: Pick<Nota, 'valor' | 'ponderacion'>[],
  esPonderada: boolean,
  id = '',
  nombre = '',
  creditos?: number
): ResultadoAsignatura {
  const notasValidas = (Array.isArray(notas) ? notas : []).filter((n) =>
    validarNotaChilena(Number(n?.valor))
  );

  if (notasValidas.length === 0) {
    return {
      id,
      nombre,
      esPonderada,
      promedioExacto: null,
      promedio: null,
      aprobada: null,
      cantidadNotas: 0,
      porcentajeEvaluado: 0,
      creditos,
    };
  }

  let promedioExacto = 0;
  let porcentajeEvaluado = 100;

  if (esPonderada) {
    const conPeso = notasValidas.map((n) => ({
      valor: Number(n.valor),
      peso: n.ponderacion !== null && Number(n.ponderacion) > 0 ? Number(n.ponderacion) : 0,
    }));
    const sumaPesos = conPeso.reduce((acc, item) => acc + item.peso, 0);

    if (sumaPesos > 0) {
      const sumaPonderada = conPeso.reduce((acc, item) => acc + item.valor * item.peso, 0);
      promedioExacto = sumaPonderada / sumaPesos;
      porcentajeEvaluado = Math.round(sumaPesos);
    } else {
      const suma = notasValidas.reduce((acc, n) => acc + Number(n.valor), 0);
      promedioExacto = suma / notasValidas.length;
      porcentajeEvaluado = 0;
    }
  } else {
    const suma = notasValidas.reduce((acc, n) => acc + Number(n.valor), 0);
    promedioExacto = suma / notasValidas.length;
    porcentajeEvaluado = 100;
  }

  const promedio = redondearNotaChilena(promedioExacto);

  return {
    id,
    nombre,
    esPonderada,
    promedioExacto,
    promedio,
    aprobada: promedio >= NOTA_APROBACION,
    cantidadNotas: notasValidas.length,
    porcentajeEvaluado,
    creditos,
  };
}

/**
 * Calcula qué nota necesita el estudiante en la próxima evaluación/examen
 * para alcanzar la nota objetivo deseada (ej. 4.0 aprobar o 5.0/5.5 eximirse).
 */
export function calcularNotaNecesaria(
  notas: Pick<Nota, 'valor' | 'ponderacion'>[],
  esPonderada: boolean,
  pesoSiguiente: number,
  notaObjetivo: number
): ResultadoNotaNecesaria {
  const notasValidas = (Array.isArray(notas) ? notas : []).filter((n) =>
    validarNotaChilena(Number(n?.valor))
  );

  if (!validarNotaChilena(notaObjetivo)) {
    return {
      notaRequerida: notaObjetivo,
      alcanzable: false,
      yaAlcanzada: false,
      mensaje: 'La nota objetivo debe estar entre 1.0 y 7.0.',
    };
  }

  let notaExacta = notaObjetivo;

  if (esPonderada) {
    const peso = Math.min(99, Math.max(1, pesoSiguiente));
    const sumaPesosActuales = notasValidas.reduce(
      (acc, n) => acc + (n.ponderacion !== null && Number(n.ponderacion) > 0 ? Number(n.ponderacion) : 0),
      0
    );
    const sumaPonderadaActual = notasValidas.reduce(
      (acc, n) =>
        acc +
        Number(n.valor) *
          (n.ponderacion !== null && Number(n.ponderacion) > 0 ? Number(n.ponderacion) : 0),
      0
    );

    const pesoTotal = sumaPesosActuales + peso;
    // Consideramos redondeo chileno: objetivo - 0.05 alcanza el objetivo redondeado
    const umbralObjetivo = Math.max(NOTA_MINIMA, notaObjetivo - 0.05);
    notaExacta = (umbralObjetivo * pesoTotal - sumaPonderadaActual) / peso;
  } else {
    const n = notasValidas.length;
    const sumaActual = notasValidas.reduce((acc, item) => acc + Number(item.valor), 0);
    const umbralObjetivo = Math.max(NOTA_MINIMA, notaObjetivo - 0.05);
    notaExacta = umbralObjetivo * (n + 1) - sumaActual;
  }

  const notaCeil = Math.ceil(notaExacta * 10 - 1e-9) / 10;

  if (notaCeil <= NOTA_MINIMA) {
    return {
      notaRequerida: NOTA_MINIMA,
      alcanzable: true,
      yaAlcanzada: true,
      mensaje: `Ya aseguras el ${notaObjetivo.toFixed(1)} incluso con un ${NOTA_MINIMA.toFixed(1)}.`,
    };
  }

  if (notaCeil > NOTA_MAXIMA) {
    return {
      notaRequerida: Number(notaCeil.toFixed(1)),
      alcanzable: false,
      yaAlcanzada: false,
      mensaje: `Necesitarías un ${notaCeil.toFixed(1)} (supera el máximo 7.0 en una sola evaluación).`,
    };
  }

  return {
    notaRequerida: Number(notaCeil.toFixed(1)),
    alcanzable: true,
    yaAlcanzada: false,
    mensaje: `Necesitas al menos un ${notaCeil.toFixed(1)} para cerrar con ${notaObjetivo.toFixed(1)}.`,
  };
}

/**
 * Motor de evaluación del Art. 10 del Decreto 67 (Ministerio de Educación de Chile).
 */
export function evaluarDecreto67(asignaturas: ResultadoAsignatura[]): ResultadoDecreto67 {
  const evaluadas = asignaturas.filter((a) => a.promedio !== null);

  if (evaluadas.length === 0) {
    return {
      codigo: 'SIN_DATOS',
      estado: 'Sin calificaciones registradas',
      promovido: null,
      reglaAplicada: null,
      promedioGeneral: null,
      totalAsignaturas: asignaturas.length,
      asignaturasEvaluadas: 0,
      aprobadasCount: 0,
      reprobadasCount: 0,
      asignaturasReprobadas: [],
      explicacion:
        'Registra al menos una asignatura con calificaciones para calcular el promedio general y evaluar las reglas de promoción del Decreto 67.',
      notaMinimaRequerida: NOTA_APROBACION,
    };
  }

  const sumaPromedios = evaluadas.reduce((acc, a) => acc + (a.promedio ?? 0), 0);
  const promedioGeneral = redondearNotaChilena(sumaPromedios / evaluadas.length);

  const reprobadas = evaluadas.filter((a) => (a.promedio ?? 0) < NOTA_APROBACION);
  const aprobadasCount = evaluadas.length - reprobadas.length;
  const reprobadasCount = reprobadas.length;

  const nombresReprobadas = reprobadas
    .map((r) => `${r.nombre} (${formatearNota(r.promedio)})`)
    .join(', ');

  // Regla 1: Aprobación directa (todas >= 4.0)
  if (reprobadasCount === 0) {
    return {
      codigo: 'APROBADO_DIRECTO',
      estado: 'Aprobado / Promovido',
      promovido: true,
      reglaAplicada: 'regla_1',
      promedioGeneral,
      totalAsignaturas: asignaturas.length,
      asignaturasEvaluadas: evaluadas.length,
      aprobadasCount,
      reprobadasCount: 0,
      asignaturasReprobadas: [],
      explicacion: `Apruebas todas tus asignaturas evaluadas (${aprobadasCount}/${evaluadas.length}) con promedio general ${formatearNota(promedioGeneral)} (mínimo exigido: 4.0).`,
      notaMinimaRequerida: 4.0,
    };
  }

  // Regla 2: 1 asignatura reprobada (< 4.0) y promedio general >= 4.5
  if (reprobadasCount === 1) {
    if (promedioGeneral >= 4.5) {
      return {
        codigo: 'PROMOVIDO_ART10_1',
        estado: 'Promovido (Art. 10 Decreto 67)',
        promovido: true,
        reglaAplicada: 'regla_2',
        promedioGeneral,
        totalAsignaturas: asignaturas.length,
        asignaturasEvaluadas: evaluadas.length,
        aprobadasCount,
        reprobadasCount: 1,
        asignaturasReprobadas: reprobadas,
        explicacion: `Tienes 1 asignatura reprobada (${nombresReprobadas}), pero tu promedio general es ${formatearNota(promedioGeneral)} (mínimo exigido: 4.5).`,
        notaMinimaRequerida: 4.5,
      };
    }

    return {
      codigo: 'EN_RIESGO_ART11',
      estado: 'En Riesgo / Repitencia (Requiere evaluación pedagógica según Art. 11)',
      promovido: false,
      reglaAplicada: 'ninguna',
      promedioGeneral,
      totalAsignaturas: asignaturas.length,
      asignaturasEvaluadas: evaluadas.length,
      aprobadasCount,
      reprobadasCount: 1,
      asignaturasReprobadas: reprobadas,
      explicacion: `Tienes 1 asignatura reprobada (${nombresReprobadas}) y tu promedio general es ${formatearNota(promedioGeneral)} (mínimo exigido para promover: 4.5).`,
      notaMinimaRequerida: 4.5,
    };
  }

  // Regla 3: 2 asignaturas reprobadas (< 4.0) y promedio general >= 5.0
  if (reprobadasCount === 2) {
    if (promedioGeneral >= 5.0) {
      return {
        codigo: 'PROMOVIDO_ART10_2',
        estado: 'Promovido (Art. 10 Decreto 67)',
        promovido: true,
        reglaAplicada: 'regla_3',
        promedioGeneral,
        totalAsignaturas: asignaturas.length,
        asignaturasEvaluadas: evaluadas.length,
        aprobadasCount,
        reprobadasCount: 2,
        asignaturasReprobadas: reprobadas,
        explicacion: `Tienes 2 asignaturas reprobadas (${nombresReprobadas}), pero tu promedio general es ${formatearNota(promedioGeneral)} (mínimo exigido: 5.0).`,
        notaMinimaRequerida: 5.0,
      };
    }

    return {
      codigo: 'EN_RIESGO_ART11',
      estado: 'En Riesgo / Repitencia (Requiere evaluación pedagógica según Art. 11)',
      promovido: false,
      reglaAplicada: 'ninguna',
      promedioGeneral,
      totalAsignaturas: asignaturas.length,
      asignaturasEvaluadas: evaluadas.length,
      aprobadasCount,
      reprobadasCount: 2,
      asignaturasReprobadas: reprobadas,
      explicacion: `Tienes 2 asignaturas reprobadas (${nombresReprobadas}) y tu promedio general es ${formatearNota(promedioGeneral)} (mínimo exigido para promover: 5.0).`,
      notaMinimaRequerida: 5.0,
    };
  }

  // 3 o más asignaturas reprobadas
  return {
    codigo: 'EN_RIESGO_ART11',
    estado: 'En Riesgo / Repitencia (Requiere evaluación pedagógica según Art. 11)',
    promovido: false,
    reglaAplicada: 'ninguna',
    promedioGeneral,
    totalAsignaturas: asignaturas.length,
    asignaturasEvaluadas: evaluadas.length,
    aprobadasCount,
    reprobadasCount,
    asignaturasReprobadas: reprobadas,
    explicacion: `Tienes ${reprobadasCount} asignaturas reprobadas (${nombresReprobadas}). El Art. 10 del Decreto 67 permite promover con un máximo de 2 asignaturas bajo 4.0.`,
    notaMinimaRequerida: 5.0,
  };
}

/**
 * Evaluación para educación superior / universitarios (ponderada por créditos SCT).
 * En universidad cada ramo se aprueba de forma independiente (>= 4.0).
 */
export function evaluarUniversitario(
  asignaturas: ResultadoAsignatura[],
  configPorId: Record<string, ConfigRamoUniversitario> = {}
): ResultadoUniversitario {
  const evaluadas = asignaturas.filter((a) => a.promedio !== null);

  const creditosTotales = asignaturas.reduce((acc, a) => {
    const cr = a.creditos ?? configPorId[a.id]?.creditos ?? 5;
    return acc + Math.max(0, cr);
  }, 0);

  if (evaluadas.length === 0) {
    return {
      estado: 'Sin calificaciones registradas',
      codigo: 'SIN_DATOS',
      ppa: null,
      promedioSimple: null,
      totalRamos: asignaturas.length,
      ramosEvaluados: 0,
      ramosAprobados: 0,
      ramosReprobados: 0,
      creditosCursados: creditosTotales,
      creditosAprobados: 0,
      creditosReprobados: 0,
      explicacion:
        'Registra tus ramos, créditos (SCT) y evaluaciones para calcular tu Promedio Ponderado Acumulado (PPA) y seguimiento de aprobación.',
    };
  }

  let sumaPonderada = 0;
  let sumaCreditosEvaluados = 0;
  let creditosAprobados = 0;
  let creditosReprobados = 0;

  for (const a of evaluadas) {
    const cr = Math.max(1, a.creditos ?? configPorId[a.id]?.creditos ?? 5);
    sumaPonderada += (a.promedio ?? 0) * cr;
    sumaCreditosEvaluados += cr;
    if ((a.promedio ?? 0) >= NOTA_APROBACION) {
      creditosAprobados += cr;
    } else {
      creditosReprobados += cr;
    }
  }

  const sumaSimple = evaluadas.reduce((acc, a) => acc + (a.promedio ?? 0), 0);
  const promedioSimple = redondearNotaChilena(sumaSimple / evaluadas.length);
  const ppa =
    sumaCreditosEvaluados > 0
      ? redondearNotaChilena(sumaPonderada / sumaCreditosEvaluados)
      : promedioSimple;

  const reprobados = evaluadas.filter((a) => (a.promedio ?? 0) < NOTA_APROBACION);
  const aprobadosCount = evaluadas.length - reprobados.length;
  const reprobadosCount = reprobados.length;
  const porcentajeCreditos =
    sumaCreditosEvaluados > 0
      ? Math.round((creditosAprobados / sumaCreditosEvaluados) * 100)
      : 0;

  if (reprobadosCount === 0) {
    return {
      estado: 'Todos los ramos aprobados',
      codigo: 'APROBADO',
      ppa,
      promedioSimple,
      totalRamos: asignaturas.length,
      ramosEvaluados: evaluadas.length,
      ramosAprobados: aprobadosCount,
      ramosReprobados: 0,
      creditosCursados: sumaCreditosEvaluados,
      creditosAprobados,
      creditosReprobados: 0,
      explicacion: `Apruebas ${aprobadosCount}/${evaluadas.length} ramos (${creditosAprobados} de ${sumaCreditosEvaluados} créditos SCT, ${porcentajeCreditos}%). Tu PPA es ${formatearNota(ppa)}.`,
    };
  }

  const nombresReprobados = reprobados
    .map((r) => `${r.nombre} (${formatearNota(r.promedio)})`)
    .join(', ');

  return {
    estado:
      reprobadosCount === 1
        ? '1 ramo bajo 4.0'
        : `${reprobadosCount} ramos bajo 4.0`,
    codigo: reprobadosCount >= Math.ceil(evaluadas.length / 2) ? 'RIESGO' : 'PARCIAL',
    ppa,
    promedioSimple,
    totalRamos: asignaturas.length,
    ramosEvaluados: evaluadas.length,
    ramosAprobados: aprobadosCount,
    ramosReprobados: reprobadosCount,
    creditosCursados: sumaCreditosEvaluados,
    creditosAprobados,
    creditosReprobados,
    explicacion: `En educación superior cada ramo se aprueba de forma independiente (≥ 4.0). Ramos bajo 4.0: ${nombresReprobados}. Avance: ${creditosAprobados}/${sumaCreditosEvaluados} SCT (${porcentajeCreditos}%).`,
  };
}

/**
 * Consolida asignaturas/ramos homónimos entre semestres de un mismo año
 * para calcular el promedio final anual por asignatura.
 */
export function consolidarAnualDecreto67(
  items: { semestreNombre: string; asignatura: AsignaturaConNotas; creditos?: number }[]
): {
  asignaturasAnuales: ResultadoAsignatura[];
  evaluacion: ResultadoDecreto67;
} {
  const grupos = new Map<
    string,
    {
      nombreOriginal: string;
      promediosSemestrales: { semestreNombre: string; promedio: number }[];
      totalNotas: number;
      creditos: number;
    }
  >();

  for (const item of items) {
    const res = calcularPromedioAsignatura(
      item.asignatura.notas,
      item.asignatura.es_ponderada,
      item.asignatura.id,
      item.asignatura.nombre,
      item.creditos
    );
    const clave = item.asignatura.nombre.trim().toLowerCase();

    if (!grupos.has(clave)) {
      grupos.set(clave, {
        nombreOriginal: item.asignatura.nombre.trim(),
        promediosSemestrales: [],
        totalNotas: 0,
        creditos: item.creditos ?? 5,
      });
    }

    const grupo = grupos.get(clave)!;
    grupo.totalNotas += res.cantidadNotas;
    if (res.promedio !== null) {
      grupo.promediosSemestrales.push({
        semestreNombre: item.semestreNombre,
        promedio: res.promedio,
      });
    }
  }

  const asignaturasAnuales: ResultadoAsignatura[] = Array.from(grupos.entries()).map(
    ([clave, grupo]) => {
      if (grupo.promediosSemestrales.length === 0) {
        return {
          id: clave,
          nombre: grupo.nombreOriginal,
          esPonderada: false,
          promedioExacto: null,
          promedio: null,
          aprobada: null,
          cantidadNotas: grupo.totalNotas,
          porcentajeEvaluado: 0,
          creditos: grupo.creditos,
          detalleSemestres: [],
        };
      }

      const suma = grupo.promediosSemestrales.reduce((acc, s) => acc + s.promedio, 0);
      const promedioExacto = suma / grupo.promediosSemestrales.length;
      const promedio = redondearNotaChilena(promedioExacto);

      return {
        id: clave,
        nombre: grupo.nombreOriginal,
        esPonderada: false,
        promedioExacto,
        promedio,
        aprobada: promedio >= NOTA_APROBACION,
        cantidadNotas: grupo.totalNotas,
        porcentajeEvaluado: 100,
        creditos: grupo.creditos,
        detalleSemestres: grupo.promediosSemestrales,
      };
    }
  );

  return {
    asignaturasAnuales,
    evaluacion: evaluarDecreto67(asignaturasAnuales),
  };
}
