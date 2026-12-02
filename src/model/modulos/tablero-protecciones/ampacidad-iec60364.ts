import type { MaterialConductor } from '../../core/tipos.js';
import type { TipoAislamiento } from '../caida-tension/norma-iec60364.js';

/**
 * Métodos de instalación de referencia según IEC 60364-5-52 (Anexo B) / AEA 90364-5-52.
 */
export type MetodoInstalacionIec = 'A1' | 'A2' | 'B1' | 'B2' | 'C' | 'D1' | 'D2' | 'E' | 'F';

/**
 * Cantidad de conductores activos cargados simultáneamente en el circuito:
 * - `2`: monofásico (L + N) o corriente continua.
 * - `3`: trifásico equilibrado (L1 + L2 + L3).
 */
export type ConductoresCargados = 2 | 3;

/**
 * Metadatos descriptivos de cada método constructivo para mostrar al electricista en obra.
 */
export interface InfoMetodoInstalacion {
  readonly id: MetodoInstalacionIec;
  readonly etiquetaCorta: string;
  readonly descripcionObra: string;
  readonly esEnterrado: boolean;
  /** Temperatura ambiente de referencia en la tabla IEC 60364-5-52 (°C): 30 °C aire / 20 °C suelo. */
  readonly tempRefTablaIecC: number;
  /** Temperatura de diseño sugerida en Argentina (AEA 90364): 40 °C aire / 25 °C suelo. */
  readonly tempDisenoSugeridaAeaC: number;
}

/** Catálogo ordenado de métodos constructivos (los más habituales de obra primero). */
export const METODOS_INSTALACION_IEC: readonly InfoMetodoInstalacion[] = Object.freeze([
  {
    id: 'B1',
    etiquetaCorta: 'B1 — Unipolares en caño',
    descripcionObra:
      'Conductores unipolares (IRAM NM 247-3) en caño embutido en mampostería o a la vista',
    esEnterrado: false,
    tempRefTablaIecC: 30,
    tempDisenoSugeridaAeaC: 40,
  },
  {
    id: 'B2',
    etiquetaCorta: 'B2 — Multipolar en caño',
    descripcionObra: 'Cable multipolar (IRAM 2178 / TPR) en caño embutido en pared o a la vista',
    esEnterrado: false,
    tempRefTablaIecC: 30,
    tempDisenoSugeridaAeaC: 40,
  },
  {
    id: 'C',
    etiquetaCorta: 'C — Multipolar sobre pared',
    descripcionObra:
      'Cable multipolar fijado directamente sobre mampostería o en bandeja no perforada',
    esEnterrado: false,
    tempRefTablaIecC: 30,
    tempDisenoSugeridaAeaC: 40,
  },
  {
    id: 'D1',
    etiquetaCorta: 'D1 — Enterrado en caño',
    descripcionObra: 'Cable subterráneo (IRAM 2178) en conducto enterrado en terreno',
    esEnterrado: true,
    tempRefTablaIecC: 20,
    tempDisenoSugeridaAeaC: 25,
  },
  {
    id: 'D2',
    etiquetaCorta: 'D2 — Directamente enterrado',
    descripcionObra: 'Cable subterráneo (IRAM 2178) directamente enterrado en zanja',
    esEnterrado: true,
    tempRefTablaIecC: 20,
    tempDisenoSugeridaAeaC: 25,
  },
  {
    id: 'E',
    etiquetaCorta: 'E — Multipolar en bandeja',
    descripcionObra: 'Cable multipolar en bandeja perforada, escalera o al aire libre',
    esEnterrado: false,
    tempRefTablaIecC: 30,
    tempDisenoSugeridaAeaC: 40,
  },
  {
    id: 'F',
    etiquetaCorta: 'F — Unipolares en bandeja',
    descripcionObra:
      'Cables unipolares en contacto (trébol o capa) en bandeja perforada / aire libre',
    esEnterrado: false,
    tempRefTablaIecC: 30,
    tempDisenoSugeridaAeaC: 40,
  },
  {
    id: 'A1',
    etiquetaCorta: 'A1 — Unipolares en durlock',
    descripcionObra:
      'Conductores unipolares en caño dentro de pared térmicamente aislante (durlock/madera)',
    esEnterrado: false,
    tempRefTablaIecC: 30,
    tempDisenoSugeridaAeaC: 40,
  },
  {
    id: 'A2',
    etiquetaCorta: 'A2 — Multipolar en durlock',
    descripcionObra: 'Cable multipolar en caño o directo dentro de pared térmicamente aislante',
    esEnterrado: false,
    tempRefTablaIecC: 30,
    tempDisenoSugeridaAeaC: 40,
  },
]);

/**
 * Secciones comerciales indexadas en las tablas IEC 60364-5-52 (mm²).
 */
const SECCIONES_TABLA_MM2: readonly number[] = [
  1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300,
];

/**
 * Ampacidades base IEC 60364-5-52 (Anexo B, Tablas B.52.2 y B.52.4) para **Cobre PVC 70 °C**
 * a temperatura de referencia de tabla (`30 °C` aire / `20 °C` suelo con `2,5 K·m/W`).
 */
const TABLA_CU_PVC_IEC: Readonly<
  Record<MetodoInstalacionIec, Readonly<Record<ConductoresCargados, readonly number[]>>>
> = Object.freeze({
  A1: {
    2: [14.5, 19.5, 26, 34, 46, 61, 80, 99, 119, 151, 182, 210, 240, 273, 321, 367],
    3: [13.5, 18, 24, 31, 42, 56, 73, 89, 108, 136, 164, 188, 216, 245, 286, 328],
  },
  A2: {
    2: [14, 18.5, 25, 32, 43, 57, 75, 92, 110, 139, 167, 192, 219, 248, 291, 334],
    3: [13, 17.5, 23, 29, 39, 52, 68, 83, 99, 125, 150, 172, 196, 223, 261, 298],
  },
  B1: {
    2: [17.5, 24, 32, 41, 57, 76, 101, 125, 151, 192, 232, 269, 300, 341, 400, 458],
    3: [15.5, 21, 28, 36, 50, 68, 89, 110, 134, 171, 207, 239, 262, 296, 346, 394],
  },
  B2: {
    2: [16.5, 23, 30, 38, 52, 69, 90, 111, 133, 168, 201, 232, 258, 294, 344, 394],
    3: [15, 20, 27, 34, 46, 62, 80, 99, 118, 149, 179, 206, 225, 255, 297, 339],
  },
  C: {
    2: [19.5, 27, 36, 46, 63, 85, 112, 138, 168, 213, 258, 299, 344, 392, 461, 530],
    3: [17.5, 24, 32, 41, 57, 76, 96, 119, 144, 184, 223, 259, 299, 341, 403, 464],
  },
  D1: {
    2: [22, 29, 38, 47, 63, 81, 104, 125, 148, 183, 216, 246, 278, 312, 361, 408],
    3: [18, 24, 31, 39, 52, 67, 86, 103, 122, 151, 179, 203, 230, 258, 297, 336],
  },
  D2: {
    2: [26, 34, 44, 56, 73, 95, 121, 146, 173, 213, 252, 287, 324, 363, 419, 474],
    3: [22, 29, 37, 46, 61, 79, 101, 122, 144, 178, 211, 240, 271, 304, 351, 396],
  },
  E: {
    2: [22, 30, 40, 51, 70, 94, 119, 148, 180, 232, 282, 328, 379, 434, 514, 593],
    3: [18.5, 25, 34, 43, 60, 80, 101, 126, 153, 196, 238, 276, 319, 364, 430, 497],
  },
  F: {
    2: [22, 30, 40, 51, 70, 94, 131, 162, 196, 251, 304, 352, 406, 463, 546, 629],
    3: [18.5, 25, 34, 43, 60, 80, 110, 137, 167, 216, 264, 308, 356, 409, 485, 561],
  },
});

/**
 * Factores de agrupamiento `k_a` de referencia IEC 60364-5-52 (Tabla B.52.17, fila 1:
 * circuitos en haz en caño, conducto o directamente sobre superficie).
 */
const TABLA_KA_AGRUPAMIENTO: Readonly<Record<number, number>> = Object.freeze({
  1: 1.0,
  2: 0.8,
  3: 0.7,
  4: 0.65,
  5: 0.6,
  6: 0.57,
  7: 0.54,
  8: 0.52,
  9: 0.5,
  12: 0.45,
});

/**
 * Opciones discretas de resistividad térmica del terreno (K·m/W) con su factor `k_s`
 * según IEC 60364-5-52 Tabla B.52.16 (referencia `2,5 K·m/W` → `k_s = 1,00`).
 */
export const FACTORES_SUELO_KS_IEC: readonly {
  readonly resistividadKmPorW: number;
  readonly etiqueta: string;
  readonly factorKs: number;
}[] = Object.freeze([
  { resistividadKmPorW: 0.5, etiqueta: '0,5 K·m/W (muy húmedo)', factorKs: 1.28 },
  { resistividadKmPorW: 0.7, etiqueta: '0,7 K·m/W (húmedo)', factorKs: 1.2 },
  { resistividadKmPorW: 1.0, etiqueta: '1,0 K·m/W (normal húmedo)', factorKs: 1.18 },
  { resistividadKmPorW: 1.5, etiqueta: '1,5 K·m/W (semiseco)', factorKs: 1.1 },
  { resistividadKmPorW: 2.0, etiqueta: '2,0 K·m/W (seco)', factorKs: 1.05 },
  { resistividadKmPorW: 2.5, etiqueta: '2,5 K·m/W (ref. IEC)', factorKs: 1.0 },
  { resistividadKmPorW: 3.0, etiqueta: '3,0 K·m/W (muy seco)', factorKs: 0.96 },
]);

/** Devuelve la ficha descriptiva del método de instalación seleccionado. */
export function obtenerInfoMetodoInstalacion(metodo: MetodoInstalacionIec): InfoMetodoInstalacion {
  const encontrada = METODOS_INSTALACION_IEC.find((m) => m.id === metodo);
  if (encontrada) return encontrada;
  return {
    id: 'B1',
    etiquetaCorta: 'B1 — Unipolares en caño',
    descripcionObra:
      'Conductores unipolares (IRAM NM 247-3) en caño embutido en mampostería o a la vista',
    esEnterrado: false,
    tempRefTablaIecC: 30,
    tempDisenoSugeridaAeaC: 40,
  };
}

/**
 * Obtiene la ampacidad base de referencia IEC 60364-5-52 (`I_z0` en A, a 30 °C aire o 20 °C suelo)
 * según método constructivo, material (`Cu`/`Al`), aislamiento (`PVC 70 °C`/`XLPE 90 °C`),
 * conductores cargados (`2`/`3`) y sección nominal (`mm²`).
 */
export function obtenerAmpacidadBaseIec60364(params: {
  readonly metodo: MetodoInstalacionIec;
  readonly material: MaterialConductor;
  readonly aislamiento: TipoAislamiento;
  readonly conductoresCargados: ConductoresCargados;
  readonly seccionMm2: number;
}): {
  readonly ampacidadBaseIz0A: number;
  readonly tempRefTablaC: number;
  readonly notaOrigen: string;
} {
  const info = obtenerInfoMetodoInstalacion(params.metodo);
  const filaCuPvc = TABLA_CU_PVC_IEC[params.metodo][params.conductoresCargados];

  // Buscar índice más cercano en las secciones normalizadas
  let idx = SECCIONES_TABLA_MM2.findIndex((s) => Math.abs(s - params.seccionMm2) < 1e-6);
  if (idx < 0) {
    idx = SECCIONES_TABLA_MM2.reduce(
      (mejor, s, i) =>
        Math.abs(s - params.seccionMm2) <
        Math.abs((SECCIONES_TABLA_MM2[mejor] ?? 0) - params.seccionMm2)
          ? i
          : mejor,
      0,
    );
  }

  let valor = filaCuPvc[idx] ?? 24;

  // Escalado térmico a XLPE/EPR 90 °C consistente con Tablas B.52.3 / B.52.5 IEC 60364-5-52:
  // aire (30 °C ref.): factor ~1,26 en secciones chicas / ~1,23 en mayores; suelo (20 °C): ~1,18
  if (params.aislamiento === 'xlpe_90') {
    const factorXlpe = info.esEnterrado ? 1.18 : params.seccionMm2 <= 16 ? 1.28 : 1.24;
    valor *= factorXlpe;
  }

  // Escalado a Aluminio según relación √(γ_Al / γ_Cu) = 0,782 (Tablas B.52.4 / B.52.5 IEC)
  if (params.material === 'aluminio') {
    valor *= 0.782;
  }

  const ampacidadBaseIz0A = valor < 30 ? Math.round(valor * 2) / 2 : Math.round(valor);
  const notaOrigen = `Ref. IEC 60364-5-52 (${params.metodo}, ${params.material === 'cobre' ? 'Cu' : 'Al'}, ${params.aislamiento === 'pvc_70' ? 'PVC 70 °C' : 'XLPE 90 °C'}, ${params.conductoresCargados} cond., base ${info.tempRefTablaIecC} °C)`;

  return {
    ampacidadBaseIz0A,
    tempRefTablaC: info.tempRefTablaIecC,
    notaOrigen,
  };
}

/**
 * Calcula el factor de corrección por temperatura ambiente `k_t` según la expresión
 * exacta de IEC 60364-5-52 Tablas B.52.14 / B.52.15:
 * `k_t = √[(θ_máx − θ_amb) / (θ_máx − θ_ref)]`.
 */
export function calcularFactorTemperaturaKt(params: {
  readonly aislamiento: TipoAislamiento;
  readonly tempAmbienteC: number;
  readonly esEnterrado: boolean;
}): number {
  const thetaMax = params.aislamiento === 'pvc_70' ? 70 : 90;
  const thetaRef = params.esEnterrado ? 20 : 30;
  const numerador = Math.max(5, thetaMax - params.tempAmbienteC);
  const denominador = thetaMax - thetaRef;
  return Math.round(Math.sqrt(numerador / denominador) * 100) / 100;
}

/**
 * Devuelve el factor de agrupamiento `k_a` de referencia IEC 60364-5-52 Tabla B.52.17
 * para `n` circuitos agrupados en el mismo caño / haz.
 */
export function calcularFactorAgrupamientoKa(cantidadCircuitos: number): number {
  const n = Math.max(1, Math.round(cantidadCircuitos));
  if (n >= 12) return 0.45;
  if (n >= 10) return 0.48;
  return TABLA_KA_AGRUPAMIENTO[n] ?? 1.0;
}

/**
 * Devuelve el factor de corrección por resistividad térmica del terreno `k_s` (solo `D1`/`D2`).
 */
export function calcularFactorSueloKs(resistividadKmPorW: number, esEnterrado: boolean): number {
  if (!esEnterrado) return 1.0;
  const cercano = FACTORES_SUELO_KS_IEC.reduce((mejor, item) =>
    Math.abs(item.resistividadKmPorW - resistividadKmPorW) <
    Math.abs(mejor.resistividadKmPorW - resistividadKmPorW)
      ? item
      : mejor,
  );
  return cercano.factorKs;
}
