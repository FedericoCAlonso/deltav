import { formatearNumeroAr, formatearRangoIntervaloAr } from '../../core/formato.js';
import {
  centroIntervalo,
  crearIntervalo,
  dividirIntervalos,
  escalarIntervalo,
  intervaloSimetrico,
  type Intervalo,
} from '../../core/intervalo.js';
import {
  type ConstantesMaterial,
  type EntradaTransparencia,
  type MaterialConductor,
  type SistemaElectrico,
  type UmbralesDecision,
} from '../../core/tipos.js';
import { calcularCircuitoEsperado } from '../lazo-caida/circuito.js';
import {
  evaluarCompatibilidad,
  type ResultadoInterpretacion,
} from '../lazo-caida/interpretacion.js';
import { SECCIONES_NORMALIZADAS_MM2 } from '../lazo-caida/tablas.js';

/**
 * Modo práctico de uso de la calculadora de Tensión y Corriente en obra.
 * - `calcular`: diseño o estimación rápida sin medición todavía.
 * - `tablero_boca`: contraste midiendo tensión en cabecera y tensión en extremo con carga.
 * - `misma_boca`: contraste estando solo en el extremo (tensión en vacío vs tensión con carga conocida).
 */
export type ModoCaidaTension = 'calcular' | 'tablero_boca' | 'misma_boca';

/**
 * Datos de entrada simplificados para calcular y contrastar caída de tensión.
 */
export interface EntradaCaidaTension {
  /** Modo elegido según qué se está haciendo en obra. */
  readonly modo: ModoCaidaTension;
  /** Monofásico (220 V) o trifásico (380 V). */
  readonly sistema: SistemaElectrico;
  /** Tensión nominal de referencia en voltios (220 o 380 V). */
  readonly tensionNominalV: number;
  /** Material del conductor. */
  readonly material: MaterialConductor;
  /** Constantes físicas configuradas del material. */
  readonly constantesMaterial: ConstantesMaterial;
  /** Sección de conductores activos en mm². */
  readonly seccionMm2: number;
  /** Largo estimado del tramo en metros. */
  readonly largoM: number;
  /** Margen de incertidumbre del largo en metros (por ejemplo ±5 m cuando va embutido). */
  readonly margenLargoM: number;
  /** Temperatura estimada del conductor en °C. */
  readonly temperaturaC: number;
  /** Corriente de carga o ensayo en amperios (A). */
  readonly corrienteA: number;
  /** Factor de potencia cos(φ) (por defecto 1,0). */
  readonly cosPhi: number;
  /** Tensión medida en origen (tablero) o en vacío (sin carga), en voltios. */
  readonly tensionOrigenV?: number;
  /** Tensión medida en extremo con carga aplicada, en voltios. */
  readonly tensionExtremoV?: number;
  /** Incertidumbre estimada del voltímetro al medir diferencia de tensión (en V, por defecto 0,4 V). */
  readonly incertidumbreVoltimetroV?: number;
}

/**
 * Comparativa rápida con la sección comercial inmediatamente superior (útil en diseño).
 */
export interface ComparativaSeccionSiguiente {
  /** Sección superior sugerida en mm². */
  readonly seccionSiguienteMm2: number;
  /** Caída central esperada en voltios con esa sección. */
  readonly caidaCentralV: number;
  /** Caída central esperada en porcentaje con esa sección. */
  readonly caidaCentralPorcentaje: number;
}

/**
 * Resultado completo del escenario Tensión y Corriente (esperado y, si hay datos, contraste medido).
 */
export interface ResultadoCaidaTension {
  /** Caída de tensión esperada como intervalo (en V). */
  readonly caidaEsperadaV: Intervalo;
  /** Caída de tensión esperada como porcentaje de U_n (%). */
  readonly caidaEsperadaPorcentaje: Intervalo;
  /** Resistencia esperada del lazo activo (en Ω). */
  readonly resistenciaEsperadaOhm: Intervalo;
  /** Tensión estimada al final del tramo partiendo de U_n (en V). */
  readonly tensionFinalEstimadaV: Intervalo;
  /** Comparativa rápida con el calibre comercial siguiente (null si ya está en el máximo). */
  readonly alternativaSeccionSuperior: ComparativaSeccionSiguiente | null;
  /** Caída real medida (V_origen - V_extremo) como intervalo, si se ingresaron tensiones. */
  readonly caidaMedidaV: Intervalo | null;
  /** Caída real medida en porcentaje respecto a V_origen (%). */
  readonly caidaMedidaPorcentaje: number | null;
  /** Resistencia aparente real deducida de ΔV / I (en Ω), si I > 0. */
  readonly resistenciaAparenteOhm: Intervalo | null;
  /** Interpretación honesta en 3 zonas comparando medido vs esperado (null en modo solo calcular). */
  readonly interpretacion: ResultadoInterpretacion | null;
  /** Fórmulas y supuestos para mostrar bajo demanda. */
  readonly transparencia: readonly EntradaTransparencia[];
}

/**
 * Calcula la caída de tensión esperada para un tramo y, cuando hay tensiones medidas en obra,
 * contrasta si la caída y la resistencia aparente responden al cable declarado.
 * @param entrada Datos del tramo y mediciones opcionales.
 * @param umbrales Umbrales editables de decisión.
 * @returns Resultado directo listo para mostrar en una sola pantalla.
 */
export function evaluarEscenarioCaida(
  entrada: EntradaCaidaTension,
  umbrales: UmbralesDecision,
): ResultadoCaidaTension {
  const largoMinM = Math.max(0.5, entrada.largoM - Math.abs(entrada.margenLargoM));
  const largoMaxM = Math.max(largoMinM, entrada.largoM + Math.abs(entrada.margenLargoM));

  const baseCircuito = calcularCircuitoEsperado({
    sistema: entrada.sistema,
    tensionNominalV: entrada.tensionNominalV,
    material: entrada.material,
    constantesMaterial: entrada.constantesMaterial,
    seccionFaseMm2: entrada.seccionMm2,
    seccionNeutroMm2: entrada.seccionMm2,
    seccionTierraMm2: entrada.seccionMm2,
    largoMinM,
    largoMaxM,
    temperaturaMinC: entrada.temperaturaC - 3,
    temperaturaMaxC: entrada.temperaturaC + 5,
    corrienteA: entrada.corrienteA,
    cosPhi: entrada.cosPhi,
    toleranciaSeccionPorcentaje: 0,
  });

  const bloque = baseCircuito.conCorreccionTemperatura;
  const caidaEsperadaV = bloque.caidaTensionV;
  const caidaEsperadaPorcentaje = bloque.caidaTensionPorcentaje;
  const resistenciaEsperadaOhm =
    entrada.sistema === 'monofasico'
      ? bloque.lazoFaseNeutroOhm
      : escalarIntervalo(bloque.porConductor.fase, Math.sqrt(3));

  const tensionFinalEstimadaV = crearIntervalo(
    entrada.tensionNominalV - caidaEsperadaV.max,
    entrada.tensionNominalV - caidaEsperadaV.min,
  );

  // Buscar la sección comercial siguiente para orientar diseño en 1 línea
  const seccionSig = SECCIONES_NORMALIZADAS_MM2.find((s) => s > entrada.seccionMm2 + 1e-6);
  let alternativaSeccionSuperior: ComparativaSeccionSiguiente | null = null;
  if (seccionSig !== undefined) {
    const razon = entrada.seccionMm2 / seccionSig;
    alternativaSeccionSuperior = {
      seccionSiguienteMm2: seccionSig,
      caidaCentralV: centroIntervalo(caidaEsperadaV) * razon,
      caidaCentralPorcentaje: centroIntervalo(caidaEsperadaPorcentaje) * razon,
    };
  }

  // Si estamos en modo solo calcular o aún faltan lecturas válidas, devolvemos el cálculo directo
  if (
    entrada.modo === 'calcular' ||
    entrada.tensionOrigenV === undefined ||
    entrada.tensionExtremoV === undefined ||
    entrada.tensionOrigenV <= 0 ||
    entrada.tensionExtremoV <= 0
  ) {
    return {
      caidaEsperadaV,
      caidaEsperadaPorcentaje,
      resistenciaEsperadaOhm,
      tensionFinalEstimadaV,
      alternativaSeccionSuperior,
      caidaMedidaV: null,
      caidaMedidaPorcentaje: null,
      resistenciaAparenteOhm: null,
      interpretacion: null,
      transparencia: baseCircuito.transparencia,
    };
  }

  const deltaVCentral = Math.max(0, entrada.tensionOrigenV - entrada.tensionExtremoV);
  const uVolt = entrada.incertidumbreVoltimetroV ?? 0.4;
  const caidaMedidaV = crearIntervalo(Math.max(0, deltaVCentral - uVolt), deltaVCentral + uVolt);
  const caidaMedidaPorcentaje = (deltaVCentral / entrada.tensionOrigenV) * 100;

  let resistenciaAparenteOhm: Intervalo | null = null;
  if (entrada.corrienteA > 0.2) {
    // Incertidumbre típica de pinza amperométrica (~2 % de I + 0,1 A)
    const uCorr = entrada.corrienteA * 0.02 + 0.05;
    const intCorriente = intervaloSimetrico(
      entrada.corrienteA,
      Math.min(entrada.corrienteA * 0.5, uCorr),
    );
    resistenciaAparenteOhm = dividirIntervalos(caidaMedidaV, intCorriente);
  }

  const interpretacionBase = evaluarCompatibilidad(caidaMedidaV, caidaEsperadaV, umbrales, {
    nombreMagnitud:
      entrada.modo === 'misma_boca'
        ? 'Caída medida en la misma boca (vacío vs carga)'
        : 'Caída medida entre tablero y boca',
    unidad: 'V',
    esResistencia: true,
  });

  // En modo misma_boca aclaramos honestamente que incluye la red/alimentador aguas arriba del tablero
  const interpretacion: ResultadoInterpretacion =
    entrada.modo === 'misma_boca' && interpretacionBase.zona === 'claramente_fuera'
      ? {
          ...interpretacionBase,
          hipotesis: [
            {
              titulo: 'Aporte del alimentador o acometida aguas arriba del tablero',
              explicacion:
                'Al medir vacío vs carga en la misma boca, la caída incluye también la línea principal antes del tablero seccional.',
              siguienteMedicion:
                'Repetir la misma prueba de vacío vs carga en bornes del tablero para separar cuánto cae antes y cuánto cae en el circuito.',
            },
            ...interpretacionBase.hipotesis,
          ],
        }
      : interpretacionBase;

  const transparenciaContraste: EntradaTransparencia = {
    titulo: 'Contraste de caída de tensión medida bajo carga',
    formula: 'ΔV_med = V_1 - V_2;  R_aparente = ΔV_med / I_med',
    valoresUsados: [
      {
        nombre: 'V₁ / V₂',
        valor: `${formatearNumeroAr(entrada.tensionOrigenV, 1)} V / ${formatearNumeroAr(entrada.tensionExtremoV, 1)} V`,
      },
      {
        nombre: 'ΔV medida',
        valor: `${formatearRangoIntervaloAr(caidaMedidaV, 'V')} (${formatearNumeroAr(caidaMedidaPorcentaje, 2)} %)`,
      },
      {
        nombre: 'R aparente (ΔV / I)',
        valor: resistenciaAparenteOhm
          ? formatearRangoIntervaloAr(resistenciaAparenteOhm, 'Ω')
          : 'Requiere I > 0,2 A',
      },
    ],
    supuestos: [
      entrada.modo === 'misma_boca'
        ? 'Se asume que la tensión de red no varió por otras cargas externas entre la toma en vacío y con carga.'
        : 'Ambas tensiones corresponden al mismo estado de carga del circuito.',
    ],
  };

  return {
    caidaEsperadaV,
    caidaEsperadaPorcentaje,
    resistenciaEsperadaOhm,
    tensionFinalEstimadaV,
    alternativaSeccionSuperior,
    caidaMedidaV,
    caidaMedidaPorcentaje,
    resistenciaAparenteOhm,
    interpretacion,
    transparencia: [transparenciaContraste, ...baseCircuito.transparencia],
  };
}
