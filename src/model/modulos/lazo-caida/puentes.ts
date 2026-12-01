import { formatearNumeroAr } from '../../core/formato.js';
import { estadisticasMuestra } from '../../core/intervalo.js';
import type { UmbralesDecision } from '../../core/tipos.js';

/**
 * Formato físico del accesorio empleado para puentear conductores en el extremo lejano.
 */
export type TipoJuegoPuente = 'ficha' | 'cocodrilos' | 'terminales' | 'otro';

/**
 * Registro histórico de una verificación/calibración del juego de puentes sobre patrón.
 */
export interface RegistroCalibracionPuente {
  /** Marca temporal ISO de la calibración. */
  readonly fechaIso: string;
  /** Resistencia media medida sobre la toma o barra patrón (en Ω). */
  readonly valorOhm: number;
  /** Dispersión (desvío estándar muestral en Ω) observada al reponer el puente. */
  readonly dispersionOhm: number;
  /** Descripción del patrón empleado (por ejemplo «Barra de cobre tablero taller»). */
  readonly patronDescripcion: string;
  /** Lecturas crudas registradas en esa calibración. */
  readonly lecturasOhm: readonly number[];
}

/**
 * Juego de puente calibrable (ficha, cocodrilos o terminales) con historial y control de deriva.
 */
export interface JuegoPuente {
  /** Identificador único del juego. */
  readonly id: string;
  /** Nombre descriptivo elegido por el electricista. */
  readonly nombre: string;
  /** Tipo constructivo del puente. */
  readonly tipo: TipoJuegoPuente;
  /** Resistencia original de referencia al estrenar/registrar el juego (en Ω). */
  readonly resistenciaOriginalOhm: number;
  /** Dispersión original observada (en Ω). */
  readonly dispersionOriginalOhm: number;
  /** Resistencia media vigente según la última calibración (en Ω). */
  readonly resistenciaActualOhm: number;
  /** Dispersión vigente (desvío estándar en Ω). */
  readonly dispersionActualOhm: number;
  /** Historial cronológico de verificaciones sobre patrón. */
  readonly historial: readonly RegistroCalibracionPuente[];
}

/**
 * Resultado de evaluar si un juego de puentes se alejó de su resistencia original.
 */
export interface EvaluacionDerivaPuente {
  /** Diferencia absoluta respecto al valor original (actual - original) en Ω. */
  readonly diferenciaOhm: number;
  /** Variación relativa en % respecto al valor original (o null si original es 0). */
  readonly diferenciaPorcentaje: number | null;
  /** Indica si la deriva supera los umbrales configurados y requiere revisar/limpiar el puente. */
  readonly alertaDeriva: boolean;
  /** Mensaje claro en español explicando el estado del puente. */
  readonly mensaje: string;
}

/**
 * Crea tres juegos de puentes iniciales editables para uso inmediato en obra.
 * @returns Lista inicial de tres juegos de puentes sin calibración verificada todavía.
 */
export function crearJuegosPuentesIniciales(): readonly JuegoPuente[] {
  return [
    {
      id: 'puente-1',
      nombre: 'Juego 1 — Ficha puenteada',
      tipo: 'ficha',
      resistenciaOriginalOhm: 0.02,
      dispersionOriginalOhm: 0.005,
      resistenciaActualOhm: 0.02,
      dispersionActualOhm: 0.005,
      historial: [],
    },
    {
      id: 'puente-2',
      nombre: 'Juego 2 — Cocodrilos',
      tipo: 'cocodrilos',
      resistenciaOriginalOhm: 0.03,
      dispersionOriginalOhm: 0.008,
      resistenciaActualOhm: 0.03,
      dispersionActualOhm: 0.008,
      historial: [],
    },
    {
      id: 'puente-3',
      nombre: 'Juego 3 — Terminales / bornera',
      tipo: 'terminales',
      resistenciaOriginalOhm: 0.015,
      dispersionOriginalOhm: 0.004,
      resistenciaActualOhm: 0.015,
      dispersionActualOhm: 0.004,
      historial: [],
    },
  ];
}

/**
 * Evalúa si la resistencia actual de un juego de puentes derivó respecto a su valor original.
 * @param puente Juego de puente a evaluar.
 * @param umbrales Umbrales de deriva configurables.
 * @returns Diagnóstico de deriva y bandera de alerta.
 */
export function evaluarDerivaPuente(
  puente: JuegoPuente,
  umbrales: UmbralesDecision,
): EvaluacionDerivaPuente {
  const diferenciaOhm = puente.resistenciaActualOhm - puente.resistenciaOriginalOhm;
  const absDif = Math.abs(diferenciaOhm);
  const diferenciaPorcentaje =
    puente.resistenciaOriginalOhm > 0 ? (absDif / puente.resistenciaOriginalOhm) * 100 : null;

  const superaAbsoluto = absDif > umbrales.derivaPuenteAbsolutaOhm;
  const superaRelativo =
    diferenciaPorcentaje !== null && diferenciaPorcentaje > umbrales.derivaPuentePorcentaje;

  // Para evitar falsas alarmas en puentes de resistencia casi nula, exige superar el umbral absoluto
  // o bien ambos cuando hay valor original significativo.
  const alertaDeriva =
    diferenciaPorcentaje !== null ? superaAbsoluto && superaRelativo : superaAbsoluto;

  const mensaje = alertaDeriva
    ? `El juego «${puente.nombre}» se alejó ${formatearNumeroAr(diferenciaOhm, 3)} Ω${diferenciaPorcentaje !== null ? ` (${formatearNumeroAr(diferenciaPorcentaje, 1)} %)` : ''} de su valor original. Conviene revisar mordazas/contactos, limpiar o recalibrar sobre barra patrón.`
    : `Compatible con su referencia original (diferencia ${formatearNumeroAr(diferenciaOhm, 3)} Ω).`;

  return {
    diferenciaOhm,
    diferenciaPorcentaje,
    alertaDeriva,
    mensaje,
  };
}

/**
 * Registra una nueva calibración sobre toma o barra patrón a partir de lecturas repetidas,
 * actualizando el valor vigente, la dispersión y el historial de forma inmutable.
 * Si el historial estaba vacío, fija además la calibración como referencia original.
 * @param puente Juego de puente a calibrar.
 * @param lecturasOhm Lecturas repetidas en ohmios tomadas sobre el patrón.
 * @param patronDescripcion Descripción del patrón usado.
 * @param fechaIso Fecha ISO de la calibración.
 * @param umbrales Umbrales de deriva para evaluar el cambio.
 * @returns Objeto con el puente actualizado y su evaluación de deriva.
 */
export function registrarCalibracionPuente(
  puente: JuegoPuente,
  lecturasOhm: readonly number[],
  patronDescripcion: string,
  fechaIso: string,
  umbrales: UmbralesDecision,
): { readonly puente: JuegoPuente; readonly deriva: EvaluacionDerivaPuente } {
  const estadisticas = estadisticasMuestra(lecturasOhm);
  const registro: RegistroCalibracionPuente = {
    fechaIso,
    valorOhm: estadisticas.media,
    dispersionOhm: estadisticas.desvioEstandar,
    patronDescripcion: patronDescripcion.trim() || 'Barra / toma patrón',
    lecturasOhm: [...lecturasOhm],
  };

  const esPrimeraCalibracion = puente.historial.length === 0;
  const actualizado: JuegoPuente = {
    ...puente,
    resistenciaOriginalOhm: esPrimeraCalibracion
      ? estadisticas.media
      : puente.resistenciaOriginalOhm,
    dispersionOriginalOhm: esPrimeraCalibracion
      ? estadisticas.desvioEstandar
      : puente.dispersionOriginalOhm,
    resistenciaActualOhm: estadisticas.media,
    dispersionActualOhm: estadisticas.desvioEstandar,
    historial: [...puente.historial, registro],
  };

  return {
    puente: actualizado,
    deriva: evaluarDerivaPuente(actualizado, umbrales),
  };
}
