import { formatearNumeroAr } from '../../core/formato.js';
import type { EntradaTransparencia, MaterialConductor } from '../../core/tipos.js';

/**
 * Tipo de sistema eléctrico soportado por el motor IEC 60364-5-52 / Guía-Anexo-BT 2.
 * - `monofasico`: corriente alterna monofásica (factor 2, tensión de fase).
 * - `trifasico`: corriente alterna trifásica equilibrada (factor √3, tensión compuesta entre fases).
 * - `continua`: corriente continua (factor 2, cos φ = 1, sin φ = 0, x = 0).
 */
export type SistemaCaidaTension = 'monofasico' | 'trifasico' | 'continua';

/**
 * Tipo de aislamiento del conductor según temperatura máxima permanente de servicio.
 * - `pvc_70`: termoplástico (PVC, θ_máx = 70 °C).
 * - `xlpe_90`: termoestable (XLPE / EPR, θ_máx = 90 °C).
 */
export type TipoAislamiento = 'pvc_70' | 'xlpe_90';

/**
 * Modo de ingreso de la carga: corriente directa `I (A)` o potencia activa `P (W)`.
 */
export type ModoEntradaCarga = 'corriente' | 'potencia';

/**
 * Serie comercial métrica IEC 60228 de secciones de conductores en mm².
 */
export const SECCIONES_COMERCIALES_IEC_MM2: readonly number[] = Object.freeze([
  1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300,
]);

/**
 * Reactancia inductiva estándar por unidad de longitud (Ω/km) según Guía-Anexo-BT 2
 * válida siempre que los aislamientos o cubiertas de los conductores estén en contacto.
 */
export const REACTANCIA_ESTANDAR_OHM_POR_KM = 0.08;

/**
 * Secciones límite (mm²) a partir de las cuales es obligatorio aplicar el modelo completo
 * con reactancia inductiva en corriente alterna (Cu ≥ 35 mm², Al ≥ 70 mm²).
 */
export const LIMITE_REACTANCIA_OBLIGATORIA_MM2: Readonly<Record<MaterialConductor, number>> =
  Object.freeze({
    cobre: 35,
    aluminio: 70,
  });

/**
 * Temperatura máxima permanente del conductor (°C) según tipo de aislamiento.
 */
export const TEMPERATURA_MAXIMA_AISLAMIENTO_C: Readonly<Record<TipoAislamiento, number>> =
  Object.freeze({
    pvc_70: 70,
    xlpe_90: 90,
  });

/**
 * Conductividades eléctricas tabuladas (m/(Ω·mm²)) según Guía-Anexo-BT 2 y UNE-HD 60364-5-52.
 * El valor a 20 °C es únicamente de referencia y NUNCA debe usarse para dimensionar líneas en carga.
 */
export const TABLA_CONDUCTIVIDAD_IEC: Readonly<
  Record<
    MaterialConductor,
    {
      /** Referencia a 20 °C (no usar para dimensionar en carga). */
      readonly ref20: number;
      /** Valor conservador a 70 °C para aislamientos termoplásticos (PVC). */
      readonly pvc_70: number;
      /** Valor conservador a 90 °C para aislamientos termoestables (XLPE/EPR). */
      readonly xlpe_90: number;
    }
  >
> = Object.freeze({
  cobre: {
    ref20: 58.0,
    pvc_70: 48.47,
    xlpe_90: 45.49,
  },
  aluminio: {
    ref20: 35.71,
    pvc_70: 29.67,
    xlpe_90: 27.8,
  },
});

/**
 * Datos opcionales para afinación térmica según ley de Ohm térmica y efecto Joule.
 */
export interface ParametrosAfinacionTermica {
  /** Temperatura ambiente del medio θ₀ (°C), p. ej. 25 °C enterrado o 40 °C al aire. */
  readonly temperaturaAmbienteC: number;
  /**
   * Intensidad máxima admisible total del tendido I_máx (A) para la sección y cantidad n adoptadas,
   * con factores de corrección (temperatura y agrupamiento) ya aplicados.
   */
  readonly corrienteMaxAdmisibleA: number;
}

/**
 * Parámetros de entrada para el cálculo y dimensionamiento de sección según IEC 60364-5-52.
 */
export interface EntradaCalculoIec60364 {
  /** Tipo de sistema eléctrico: monofásico CA, trifásico CA o corriente continua. */
  readonly sistema: SistemaCaidaTension;
  /** Tensión nominal del sistema U (V): de fase en monofásica/CC, entre fases en trifásica. */
  readonly tensionNominalV: number;
  /** Material conductor: cobre o aluminio. */
  readonly material: MaterialConductor;
  /** Aislamiento del conductor: termoplástico (PVC 70 °C) o termoestable (XLPE/EPR 90 °C). */
  readonly aislamiento: TipoAislamiento;
  /** Longitud simple de la línea L (m). */
  readonly largoM: number;
  /** Cómo se ingresa la carga: por corriente I (A) o por potencia activa P (W). */
  readonly modoCarga: ModoEntradaCarga;
  /** Corriente de servicio I (A) cuando `modoCarga === 'corriente'`. */
  readonly corrienteA: number;
  /** Potencia activa de la carga P (W) cuando `modoCarga === 'potencia'`. */
  readonly potenciaW: number;
  /** Factor de potencia cos(φ) en `(0, 1]`. En CC se fija automáticamente en 1. */
  readonly cosPhi: number;
  /** Caída de tensión máxima admisible en porcentaje (%). Valor editable (verificar AEA 90364). */
  readonly caidaAdmisiblePorcentaje: number;
  /**
   * Cantidad mínima/inicial de conductores en paralelo por fase (entero ≥ 1).
   * Si el modelo exige más conductores para resolver el denominador o la sección máxima, se incrementa automáticamente.
   */
  readonly conductoresPorFaseInicial?: number;
  /**
   * Si es `true`, permite omitir la reactancia (x = 0) SOLO cuando es reglamentariamente aceptable
   * (CC, o Cu < 35 mm² / Al < 70 mm²). Si la sección alcanza el límite, el motor aplica x obligatoriamente.
   */
  readonly despreciarReactanciaSiPermitido?: boolean;
  /** Reactancia inductiva por unidad de longitud x (Ω/km). Por defecto 0,08 Ω/km. */
  readonly reactanciaOhmPorKm?: number;
  /** Indica si los conductores van físicamente separados (invalida x = 0,08 Ω/km). */
  readonly conductoresSeparados?: boolean;
  /** Sección comercial máxima práctica por conductor individual (mm²). Por defecto 240 mm². */
  readonly seccionMaximaIndividualMm2?: number;
  /** Parámetros opcionales de afinación térmica (θ₀ e I_máx corregida). */
  readonly afinacionTermica?: ParametrosAfinacionTermica;
}

/**
 * Resultado de la verificación exacta de caída de tensión para una configuración `n × s` dada.
 */
export interface ResultadoVerificacionCaidaIec {
  /** Cantidad de conductores en paralelo por fase `n`. */
  readonly conductoresPorFase: number;
  /** Sección individual de cada conductor `s` (mm²). */
  readonly seccionIndividualMm2: number;
  /** Sección total de la fase `S = n · s` (mm²). */
  readonly seccionTotalMm2: number;
  /** Conductividad empleada γ en m/(Ω·mm²). */
  readonly conductividadMporOhmMm2: number;
  /** Reactancia empleada x en Ω/km (0 si CC o despreciada). */
  readonly reactanciaAplicadaOhmPorKm: number;
  /** Componente resistiva de la caída de tensión ΔU_R (V). */
  readonly caidaResistivaV: number;
  /** Componente reactiva de la caída de tensión ΔU_X (V). */
  readonly caidaReactivaV: number;
  /** Caída de tensión total resultante ΔU = ΔU_R + ΔU_X (V). */
  readonly caidaTotalV: number;
  /** Caída de tensión porcentual resultante ΔU% (%). */
  readonly caidaPorcentaje: number;
}

/**
 * Resultado de la afinación térmica opcional por temperatura real de servicio θ.
 */
export interface ResultadoAfinacionTermica {
  /** Temperatura ambiente del medio θ₀ (°C). */
  readonly temperaturaAmbienteC: number;
  /** Intensidad máxima admisible corregida I_máx (A) ingresada. */
  readonly corrienteMaxAdmisibleA: number;
  /** Relación de carga I / I_máx. */
  readonly factorCarga: number;
  /** Temperatura real calculada del conductor θ (°C). */
  readonly temperaturaRealConductorC: number;
  /** Resistividad a la temperatura real ρ_θ (Ω·mm²/m). */
  readonly resistividadRealOhmMm2PorM: number;
  /** Conductividad real γ = 1 / ρ_θ (m/(Ω·mm²)). */
  readonly conductividadRealMporOhmMm2: number;
  /** Sección teórica total recalculada S_afinada (mm²). */
  readonly seccionTotalCalculadaMm2: number;
  /** Sección teórica individual s_afinada = S / n (mm²). */
  readonly seccionIndividualCalculadaMm2: number;
  /** Sección comercial normalizada resultante con afinación térmica (mm²). */
  readonly seccionNormalizadaMm2: number;
  /** Indica si la afinación permite bajar al menos un escalón respecto al cálculo conservador. */
  readonly permiteReducirSeccion: boolean;
  /** Indica si la corriente de servicio supera I_máx (sobrecarga térmica; no se puede optimizar). */
  readonly superaIntensidadAdmisible: boolean;
  /** Verificación final de caída con la sección afinada. */
  readonly verificacionFinal: ResultadoVerificacionCaidaIec;
}

/**
 * Resultado completo del dimensionamiento de sección mínima por caída de tensión (IEC 60364-5-52).
 */
export interface ResultadoDimensionamientoIec {
  /** Corriente de servicio efectiva I (A), ya sea ingresada o derivada de P. */
  readonly corrienteEfectivaA: number;
  /** Potencia activa equivalente P (W), ya sea ingresada o derivada de I. */
  readonly potenciaEfectivaW: number;
  /** Factor de potencia efectivo cos(φ) (1 en CC). */
  readonly cosPhiEfectivo: number;
  /** Seno del ángulo sin(φ) = √(1 - cos²φ) (0 en CC). */
  readonly sinPhiEfectivo: number;
  /** Caída de tensión máxima admisible ΔU_adm (V). */
  readonly caidaAdmisibleV: number;
  /** Conductividad conservadora usada a temperatura máxima del aislamiento γ (m/(Ω·mm²)). */
  readonly conductividadConservadoraMporOhmMm2: number;
  /** Temperatura máxima del aislamiento θ_máx (°C). */
  readonly temperaturaMaximaAislamientoC: number;
  /** Indica si se aplicó la fórmula completa con reactancia o la simplificada (x = 0). */
  readonly usoModeloCompletoConReactancia: boolean;
  /** Indica si el motor forzó la reactancia obligatoriamente por superar 35 mm² (Cu) o 70 mm² (Al). */
  readonly reactanciaForzadaPorSeccion: boolean;
  /** Reactancia aplicada en Ω/km (0 si simplificado o CC). */
  readonly reactanciaAplicadaOhmPorKm: number;
  /** Cantidad de conductores en paralelo por fase adoptada `n`. */
  readonly conductoresPorFase: number;
  /** Motivo por el cual se incrementó `n`, o `null` si se resolvió con el `n` inicial. */
  readonly motivoIncrementoParalelo: string | null;
  /** Sección total teórica calculada S (mm²). */
  readonly seccionTotalCalculadaMm2: number;
  /** Sección individual teórica s = S / n (mm²). */
  readonly seccionIndividualCalculadaMm2: number;
  /** Sección comercial normalizada inmediata superior por conductor (mm²). */
  readonly seccionNormalizadaMm2: number;
  /** Verificación de caída de tensión real con `n × s_normalizada` y γ conservadora. */
  readonly verificacionFinal: ResultadoVerificacionCaidaIec;
  /** Resultado de afinación térmica opcional si el usuario proveyó θ₀ e I_máx. */
  readonly afinacionTermica: ResultadoAfinacionTermica | null;
  /** Advertencias técnicas y recordatorios reglamentarios obligatorios. */
  readonly advertencias: readonly string[];
  /** Justificación paso a paso para el panel de transparencia. */
  readonly transparencia: readonly EntradaTransparencia[];
}

/**
 * Devuelve el factor de configuración del sistema eléctrico:
 * 2 para monofásico y corriente continua (ida y vuelta), √3 para trifásico entre fases.
 */
export function factorSistemaCaida(sistema: SistemaCaidaTension): number {
  return sistema === 'trifasico' ? Math.sqrt(3) : 2;
}

/**
 * Devuelve la conductividad conservadora tabulada γ en m/(Ω·mm²) a la temperatura máxima
 * permanente del aislamiento (70 °C PVC o 90 °C XLPE/EPR).
 * @param material Material conductor (`cobre` o `aluminio`).
 * @param aislamiento Tipo de aislamiento (`pvc_70` o `xlpe_90`).
 * @returns Conductividad eléctrica en m/(Ω·mm²).
 */
export function obtenerConductividadConservadora(
  material: MaterialConductor,
  aislamiento: TipoAislamiento,
): number {
  return TABLA_CONDUCTIVIDAD_IEC[material][aislamiento];
}

/**
 * Calcula la resistividad eléctrica ρ_θ (Ω·mm²/m) a una temperatura real θ (°C) según:
 * - Cobre (UNE 20003 / IEC 28): ρ_Cu,θ = (1 / 58) · [1 + 0,00393 · (θ - 20)]
 * - Aluminio (UNE 21096 / IEC 121): ρ_Al,θ = 0,028 · [1 + 0,00407 · (θ - 20)]
 * @param material Material conductor.
 * @param temperaturaC Temperatura real del conductor θ en °C.
 * @returns Resistividad ρ_θ en Ω·mm²/m.
 */
export function calcularResistividadRealIec(
  material: MaterialConductor,
  temperaturaC: number,
): number {
  if (material === 'cobre') {
    return (1 / 58) * (1 + 0.00393 * (temperaturaC - 20));
  }
  return 0.028 * (1 + 0.00407 * (temperaturaC - 20));
}

/**
 * Calcula la conductividad eléctrica real γ = 1 / ρ_θ en m/(Ω·mm²) para una temperatura θ (°C).
 * @param material Material conductor.
 * @param temperaturaC Temperatura real del conductor θ en °C.
 * @returns Conductividad eléctrica en m/(Ω·mm²).
 */
export function calcularConductividadRealIec(
  material: MaterialConductor,
  temperaturaC: number,
): number {
  const rho = calcularResistividadRealIec(material, temperaturaC);
  if (rho <= 0) {
    throw new RangeError('La resistividad calculada debe ser mayor que cero.');
  }
  return 1 / rho;
}

/**
 * Resuelve la corriente efectiva I (A) y la potencia activa P (W) según el modo de entrada.
 */
export function resolverCorrienteYPotencia(
  sistema: SistemaCaidaTension,
  tensionNominalV: number,
  modoCarga: ModoEntradaCarga,
  corrienteA: number,
  potenciaW: number,
  cosPhi: number,
): {
  readonly corrienteEfectivaA: number;
  readonly potenciaEfectivaW: number;
  readonly cosPhiEfectivo: number;
  readonly sinPhiEfectivo: number;
} {
  const cosPhiEfectivo = sistema === 'continua' ? 1 : Math.min(1, Math.max(0.05, cosPhi));
  const sinPhiEfectivo =
    sistema === 'continua' ? 0 : Math.sqrt(Math.max(0, 1 - cosPhiEfectivo * cosPhiEfectivo));

  if (modoCarga === 'potencia') {
    const p = Math.max(0, potenciaW);
    const divisor =
      sistema === 'trifasico'
        ? Math.sqrt(3) * tensionNominalV * cosPhiEfectivo
        : tensionNominalV * cosPhiEfectivo;
    const i = divisor > 0 ? p / divisor : 0;
    return {
      corrienteEfectivaA: i,
      potenciaEfectivaW: p,
      cosPhiEfectivo,
      sinPhiEfectivo,
    };
  }

  const i = Math.max(0, corrienteA);
  const p =
    sistema === 'trifasico'
      ? Math.sqrt(3) * tensionNominalV * i * cosPhiEfectivo
      : tensionNominalV * i * cosPhiEfectivo;
  return {
    corrienteEfectivaA: i,
    potenciaEfectivaW: p,
    cosPhiEfectivo,
    sinPhiEfectivo,
  };
}

/**
 * Calcula la caída de tensión (resistiva, reactiva y total) para una configuración `n × s` dada,
 * aplicando el modelo fasorial proyectado de la Guía-Anexo-BT 2 y UNE-HD 60364-5-52.
 */
export function calcularCaidaIec60364(params: {
  readonly sistema: SistemaCaidaTension;
  readonly tensionNominalV: number;
  readonly largoM: number;
  readonly corrienteA: number;
  readonly cosPhi: number;
  readonly conductividadMporOhmMm2: number;
  readonly seccionIndividualMm2: number;
  readonly conductoresPorFase: number;
  readonly reactanciaOhmPorKm: number;
}): ResultadoVerificacionCaidaIec {
  const k = factorSistemaCaida(params.sistema);
  const n = Math.max(1, Math.round(params.conductoresPorFase));
  const s = Math.max(0.1, params.seccionIndividualMm2);
  const S = n * s;
  const cosPhi = params.sistema === 'continua' ? 1 : Math.min(1, Math.max(0.05, params.cosPhi));
  const sinPhi = params.sistema === 'continua' ? 0 : Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
  const x = params.sistema === 'continua' ? 0 : Math.max(0, params.reactanciaOhmPorKm);

  const caidaResistivaV =
    (k * params.largoM * params.corrienteA * cosPhi) / (params.conductividadMporOhmMm2 * S);
  const caidaReactivaV = k * 1e-3 * (x / n) * params.largoM * params.corrienteA * sinPhi;
  const caidaTotalV = caidaResistivaV + caidaReactivaV;
  const caidaPorcentaje =
    params.tensionNominalV > 0 ? (caidaTotalV / params.tensionNominalV) * 100 : 0;

  return {
    conductoresPorFase: n,
    seccionIndividualMm2: s,
    seccionTotalMm2: S,
    conductividadMporOhmMm2: params.conductividadMporOhmMm2,
    reactanciaAplicadaOhmPorKm: x,
    caidaResistivaV,
    caidaReactivaV,
    caidaTotalV,
    caidaPorcentaje,
  };
}

/**
 * Selecciona la sección comercial normalizada inmediata superior o igual a la calculada.
 */
function seleccionarSeccionNormalizada(
  seccionCalculadaMm2: number,
  seccionMaximaMm2: number,
): number | null {
  const disponibles = SECCIONES_COMERCIALES_IEC_MM2.filter((s) => s <= seccionMaximaMm2 + 1e-9);
  const encontrada = disponibles.find((s) => s >= seccionCalculadaMm2 - 1e-9);
  return encontrada ?? null;
}

/**
 * Resuelve `n` y `S` iterando conductores en paralelo cuando el término reactivo agota el margen
 * de caída admisible o cuando la sección individual supera el máximo comercial práctico.
 */
function resolverSeccionYParalelo(params: {
  readonly sistema: SistemaCaidaTension;
  readonly largoM: number;
  readonly corrienteA: number;
  readonly cosPhi: number;
  readonly sinPhi: number;
  readonly caidaAdmisibleV: number;
  readonly conductividad: number;
  readonly reactanciaOhmPorKm: number;
  readonly nInicial: number;
  readonly seccionMaximaMm2: number;
}): {
  readonly n: number;
  readonly seccionTotalCalcMm2: number;
  readonly seccionIndividualCalcMm2: number;
  readonly seccionNormalizadaMm2: number;
  readonly motivoIncremento: string | null;
} {
  const k = factorSistemaCaida(params.sistema);
  const maxN = 12;
  let motivoIncremento: string | null = null;

  for (let n = Math.max(1, Math.round(params.nInicial)); n <= maxN; n += 1) {
    const terminoReactivo =
      k *
      1e-3 *
      (params.reactanciaOhmPorKm / n) *
      params.largoM *
      params.corrienteA *
      params.sinPhi;
    const margenResistivo = params.caidaAdmisibleV - terminoReactivo;

    if (margenResistivo <= 1e-6) {
      motivoIncremento = `Con n = ${n}, la caída reactiva (${formatearNumeroAr(terminoReactivo, 2)} V) alcanza o supera ΔU admisible (${formatearNumeroAr(params.caidaAdmisibleV, 2)} V); se incrementa el número de conductores en paralelo por fase.`;
      continue;
    }

    const sTotal =
      (k * params.largoM * params.corrienteA * params.cosPhi) /
      (params.conductividad * margenResistivo);
    const sIndividual = sTotal / n;
    const sNorm = seleccionarSeccionNormalizada(sIndividual, params.seccionMaximaMm2);

    if (sNorm !== null) {
      return {
        n,
        seccionTotalCalcMm2: sTotal,
        seccionIndividualCalcMm2: sIndividual,
        seccionNormalizadaMm2: sNorm,
        motivoIncremento,
      };
    }

    motivoIncremento = `Con n = ${n}, la sección individual requerida (${formatearNumeroAr(sIndividual, 1)} mm²) supera el máximo comercial configurado (${formatearNumeroAr(params.seccionMaximaMm2, 0)} mm²); se incrementa el paralelismo por fase.`;
  }

  // Caso extremo: devolvemos el límite con n = maxN y la mayor sección disponible
  const n = maxN;
  const terminoReactivo =
    k * 1e-3 * (params.reactanciaOhmPorKm / n) * params.largoM * params.corrienteA * params.sinPhi;
  const margenResistivo = Math.max(1e-3, params.caidaAdmisibleV - terminoReactivo);
  const sTotal =
    (k * params.largoM * params.corrienteA * params.cosPhi) /
    (params.conductividad * margenResistivo);
  const mayorDisponible =
    SECCIONES_COMERCIALES_IEC_MM2.filter((s) => s <= params.seccionMaximaMm2 + 1e-9).at(-1) ?? 300;
  return {
    n,
    seccionTotalCalcMm2: sTotal,
    seccionIndividualCalcMm2: sTotal / n,
    seccionNormalizadaMm2: mayorDisponible,
    motivoIncremento:
      'Incluso con 12 conductores en paralelo por fase la caída exige revisar la arquitectura del alimentador (tensión, recorrido o ΔU admisible).',
  };
}

/**
 * Dimensiona la sección mínima por el criterio de caída de tensión según la Guía-Anexo-BT 2
 * y la norma UNE-HD 60364-5-52 (IEC 60364-5-52), verificando reactancia, paralelismo `n`,
 * conductividad conservadora (70 °C / 90 °C), afinación térmica opcional y transparencia paso a paso.
 * @param entrada Parámetros de la línea y criterios de diseño.
 * @returns Resultado completo del dimensionamiento y su verificación final.
 */
export function dimensionarSeccionIec60364(
  entrada: EntradaCalculoIec60364,
): ResultadoDimensionamientoIec {
  const tensionNominalV = Math.max(1, entrada.tensionNominalV);
  const largoM = Math.max(0.5, entrada.largoM);
  const caidaAdmisiblePct = Math.max(0.1, entrada.caidaAdmisiblePorcentaje);
  const caidaAdmisibleV = (caidaAdmisiblePct / 100) * tensionNominalV;
  const nInicial = Math.max(1, Math.round(entrada.conductoresPorFaseInicial ?? 1));
  const seccionMaximaMm2 = Math.max(16, entrada.seccionMaximaIndividualMm2 ?? 240);

  const { corrienteEfectivaA, potenciaEfectivaW, cosPhiEfectivo, sinPhiEfectivo } =
    resolverCorrienteYPotencia(
      entrada.sistema,
      tensionNominalV,
      entrada.modoCarga,
      entrada.corrienteA,
      entrada.potenciaW,
      entrada.cosPhi,
    );

  const temperaturaMaximaAislamientoC = TEMPERATURA_MAXIMA_AISLAMIENTO_C[entrada.aislamiento];
  const conductividadConservadora = obtenerConductividadConservadora(
    entrada.material,
    entrada.aislamiento,
  );
  const reactanciaConfigurada = Math.max(
    0,
    entrada.reactanciaOhmPorKm ?? REACTANCIA_ESTANDAR_OHM_POR_KM,
  );
  const limiteReactanciaMm2 = LIMITE_REACTANCIA_OBLIGATORIA_MM2[entrada.material];

  const advertencias: string[] = [];
  if (entrada.conductoresSeparados && entrada.sistema !== 'continua') {
    advertencias.push(
      'Conductores separados físicamente: el valor estándar x = 0,08 Ω/km deja de ser válido porque la reactancia aumenta; corresponde calcular x según la geometría del tendido.',
    );
  }

  // Paso 3 y 4: determinar si se aplica reactancia y resolver (n, s)
  const intentarSinReactancia =
    entrada.sistema === 'continua' || Boolean(entrada.despreciarReactanciaSiPermitido);

  let reactanciaAplicada = intentarSinReactancia ? 0 : reactanciaConfigurada;
  let reactanciaForzadaPorSeccion = false;

  let solucion = resolverSeccionYParalelo({
    sistema: entrada.sistema,
    largoM,
    corrienteA: corrienteEfectivaA,
    cosPhi: cosPhiEfectivo,
    sinPhi: sinPhiEfectivo,
    caidaAdmisibleV,
    conductividad: conductividadConservadora,
    reactanciaOhmPorKm: reactanciaAplicada,
    nInicial,
    seccionMaximaMm2,
  });

  // Regla obligatoria: en CA, si Cu ≥ 35 mm² o Al ≥ 70 mm², no se puede despreciar x
  if (
    entrada.sistema !== 'continua' &&
    reactanciaAplicada === 0 &&
    solucion.seccionNormalizadaMm2 >= limiteReactanciaMm2
  ) {
    reactanciaAplicada = reactanciaConfigurada;
    reactanciaForzadaPorSeccion = true;
    solucion = resolverSeccionYParalelo({
      sistema: entrada.sistema,
      largoM,
      corrienteA: corrienteEfectivaA,
      cosPhi: cosPhiEfectivo,
      sinPhi: sinPhiEfectivo,
      caidaAdmisibleV,
      conductividad: conductividadConservadora,
      reactanciaOhmPorKm: reactanciaAplicada,
      nInicial,
      seccionMaximaMm2,
    });
    advertencias.push(
      `Se aplicó obligatoriamente el modelo completo con reactancia (x = ${formatearNumeroAr(reactanciaAplicada, 2)} Ω/km): para ${entrada.material} de ${limiteReactanciaMm2} mm² o superior no se puede despreciar x.`,
    );
  }

  const usoModeloCompletoConReactancia = entrada.sistema !== 'continua' && reactanciaAplicada > 0;

  if (solucion.motivoIncremento) {
    advertencias.push(solucion.motivoIncremento);
  }

  const verificacionFinal = calcularCaidaIec60364({
    sistema: entrada.sistema,
    tensionNominalV,
    largoM,
    corrienteA: corrienteEfectivaA,
    cosPhi: cosPhiEfectivo,
    conductividadMporOhmMm2: conductividadConservadora,
    seccionIndividualMm2: solucion.seccionNormalizadaMm2,
    conductoresPorFase: solucion.n,
    reactanciaOhmPorKm: reactanciaAplicada,
  });

  // Paso 6: afinación térmica opcional si el usuario proveyó θ₀ e I_máx corregida
  let afinacionTermica: ResultadoAfinacionTermica | null = null;
  if (
    entrada.afinacionTermica &&
    entrada.afinacionTermica.corrienteMaxAdmisibleA > 0 &&
    Number.isFinite(entrada.afinacionTermica.temperaturaAmbienteC)
  ) {
    const theta0 = entrada.afinacionTermica.temperaturaAmbienteC;
    const iMax = entrada.afinacionTermica.corrienteMaxAdmisibleA;
    const factorCarga = corrienteEfectivaA / iMax;
    const superaIntensidadAdmisible = factorCarga > 1;
    const thetaReal = theta0 + (temperaturaMaximaAislamientoC - theta0) * factorCarga * factorCarga;
    const rhoReal = calcularResistividadRealIec(entrada.material, thetaReal);
    const gammaReal = 1 / rhoReal;

    const k = factorSistemaCaida(entrada.sistema);
    const terminoReactivo =
      k * 1e-3 * (reactanciaAplicada / solucion.n) * largoM * corrienteEfectivaA * sinPhiEfectivo;
    const margenResistivo = Math.max(1e-6, caidaAdmisibleV - terminoReactivo);
    const sTotalAfinada =
      (k * largoM * corrienteEfectivaA * cosPhiEfectivo) / (gammaReal * margenResistivo);
    const sIndAfinada = sTotalAfinada / solucion.n;
    const sNormAfinada =
      seleccionarSeccionNormalizada(sIndAfinada, seccionMaximaMm2) ??
      solucion.seccionNormalizadaMm2;

    const permiteReducirSeccion =
      !superaIntensidadAdmisible && sNormAfinada < solucion.seccionNormalizadaMm2;

    const verificacionAfinada = calcularCaidaIec60364({
      sistema: entrada.sistema,
      tensionNominalV,
      largoM,
      corrienteA: corrienteEfectivaA,
      cosPhi: cosPhiEfectivo,
      conductividadMporOhmMm2: gammaReal,
      seccionIndividualMm2: sNormAfinada,
      conductoresPorFase: solucion.n,
      reactanciaOhmPorKm: reactanciaAplicada,
    });

    afinacionTermica = {
      temperaturaAmbienteC: theta0,
      corrienteMaxAdmisibleA: iMax,
      factorCarga,
      temperaturaRealConductorC: thetaReal,
      resistividadRealOhmMm2PorM: rhoReal,
      conductividadRealMporOhmMm2: gammaReal,
      seccionTotalCalculadaMm2: sTotalAfinada,
      seccionIndividualCalculadaMm2: sIndAfinada,
      seccionNormalizadaMm2: sNormAfinada,
      permiteReducirSeccion,
      superaIntensidadAdmisible,
      verificacionFinal: verificacionAfinada,
    };

    if (superaIntensidadAdmisible) {
      advertencias.push(
        `La corriente de servicio (${formatearNumeroAr(corrienteEfectivaA, 1)} A) supera la intensidad máxima admisible ingresada (${formatearNumeroAr(iMax, 1)} A): prevalece el criterio térmico (I_máx) y no corresponde optimizar hacia abajo.`,
      );
    }
  }

  // Recordatorio obligatorio (Paso 5) + regla de honestidad AEA 90364
  advertencias.push(
    'La sección definitiva debe ser la mayor entre la exigida por caída de tensión, la intensidad máxima admisible (I_máx con factores de corrección) y cortocircuito. Confirmá el límite ΔU% aplicable en tu ejemplar vigente de AEA 90364.',
  );

  // Transparencia paso a paso
  const etiquetaSistema =
    entrada.sistema === 'trifasico'
      ? 'Trifásico CA (factor √3)'
      : entrada.sistema === 'continua'
        ? 'Corriente continua (factor 2, x = 0)'
        : 'Monofásico CA (factor 2)';

  const etiquetaAislamiento =
    entrada.aislamiento === 'pvc_70'
      ? 'Termoplástico PVC (θ_máx = 70 °C)'
      : 'Termoestable XLPE/EPR (θ_máx = 90 °C)';

  const formulaSeccion =
    entrada.sistema === 'continua'
      ? entrada.modoCarga === 'potencia'
        ? 'S = (2 · L · P) / (γ · ΔU · U)'
        : 'S = (2 · L · I) / (γ · ΔU)'
      : usoModeloCompletoConReactancia
        ? entrada.sistema === 'trifasico'
          ? 'S = (√3 · L · I · cos φ) / [γ · (ΔU - √3 · 10⁻³ · (x/n) · L · I · sin φ)]'
          : 'S = (2 · L · I · cos φ) / [γ · (ΔU - 2 · 10⁻³ · (x/n) · L · I · sin φ)]'
        : entrada.sistema === 'trifasico'
          ? 'S = (L · P) / (γ · ΔU · U)  [x = 0]'
          : 'S = (2 · L · P) / (γ · ΔU · U)  [x = 0]';

  const formulaCaida =
    entrada.sistema === 'trifasico'
      ? 'ΔU = (√3 · L · I · cos φ) / (γ · S) + √3 · 10⁻³ · (x/n) · L · I · sin φ'
      : entrada.sistema === 'continua'
        ? 'ΔU = (2 · L · I) / (γ · S)'
        : 'ΔU = (2 · L · I · cos φ) / (γ · S) + 2 · 10⁻³ · (x/n) · L · I · sin φ';

  const transparencia: EntradaTransparencia[] = [
    {
      titulo: '1. Datos, conversión y conductividad conservadora (IEC 60364-5-52)',
      formula: 'ΔU_adm = (ΔU% / 100) · U;  sin φ = √(1 - cos²φ)',
      valoresUsados: [
        {
          nombre: 'Sistema / U',
          valor: `${etiquetaSistema} · ${formatearNumeroAr(tensionNominalV, 0)} V`,
        },
        {
          nombre: 'Carga (I / P / cos φ)',
          valor: `${formatearNumeroAr(corrienteEfectivaA, 2)} A · ${formatearNumeroAr(potenciaEfectivaW, 0)} W · cos φ = ${formatearNumeroAr(cosPhiEfectivo, 2)} (sin φ = ${formatearNumeroAr(sinPhiEfectivo, 3)})`,
        },
        {
          nombre: 'ΔU admisible',
          valor: `${formatearNumeroAr(caidaAdmisibleV, 2)} V (${formatearNumeroAr(caidaAdmisiblePct, 1)} % — editable, verificar AEA 90364)`,
        },
        {
          nombre: 'Material y aislamiento',
          valor: `${entrada.material === 'cobre' ? 'Cobre (Cu)' : 'Aluminio (Al)'} · ${etiquetaAislamiento}`,
        },
        {
          nombre: 'γ conservadora',
          valor: `${formatearNumeroAr(conductividadConservadora, 2)} m/(Ω·mm²) (no se usa el valor a 20 °C)`,
        },
      ],
      supuestos: [
        'Guía-Anexo-BT 2 y UNE-HD 60364-5-52 (IEC 60364-5-52): se dimensiona a la temperatura máxima permanente del aislamiento.',
        usoModeloCompletoConReactancia
          ? `Reactancia inductiva incluida: x = ${formatearNumeroAr(reactanciaAplicada, 2)} Ω/km${entrada.conductoresSeparados ? ' (ATENCIÓN: conductores separados; ajustar x según geometría)' : ' (aislamientos/cubiertas en contacto)'}.`
          : 'Reactancia despreciada (x = 0 Ω/km), válido en CC o secciones menores a 35 mm² (Cu) / 70 mm² (Al).',
      ],
    },
    {
      titulo: '2. Sección mínima calculada y verificación real',
      formula: `${formulaSeccion}  →  ${formulaCaida}`,
      valoresUsados: [
        {
          nombre: 'Sección teórica S / s',
          valor: `S = ${formatearNumeroAr(solucion.seccionTotalCalcMm2, 2)} mm² (${solucion.n} × ${formatearNumeroAr(solucion.seccionIndividualCalcMm2, 2)} mm²)`,
        },
        {
          nombre: 'Sección normalizada adoptada',
          valor: `${solucion.n} × ${formatearNumeroAr(solucion.seccionNormalizadaMm2, solucion.seccionNormalizadaMm2 % 1 === 0 ? 0 : 1)} mm² (S = ${formatearNumeroAr(verificacionFinal.seccionTotalMm2, 1)} mm²)`,
        },
        {
          nombre: 'ΔU real verificada',
          valor: `${formatearNumeroAr(verificacionFinal.caidaTotalV, 2)} V (${formatearNumeroAr(verificacionFinal.caidaPorcentaje, 2)} %) = ΔU_R ${formatearNumeroAr(verificacionFinal.caidaResistivaV, 2)} V + ΔU_X ${formatearNumeroAr(verificacionFinal.caidaReactivaV, 2)} V`,
        },
      ],
      supuestos: [
        'Se adopta la sección comercial normalizada inmediata superior por cada conductor en paralelo.',
        'La sección final reglamentaria debe cumplir también intensidad máxima admisible (I_máx) y cortocircuito.',
      ],
    },
  ];

  if (afinacionTermica) {
    transparencia.push({
      titulo: '3. Afinación por temperatura real de servicio (Joule)',
      formula:
        entrada.material === 'cobre'
          ? 'θ = θ₀ + (θ_máx - θ₀)·(I/I_máx)²;  ρ_Cu,θ = (1/58)·[1 + 0,00393·(θ - 20)];  γ = 1/ρ_θ'
          : 'θ = θ₀ + (θ_máx - θ₀)·(I/I_máx)²;  ρ_Al,θ = 0,028·[1 + 0,00407·(θ - 20)];  γ = 1/ρ_θ',
      valoresUsados: [
        {
          nombre: 'θ₀ / I_máx corregida',
          valor: `${formatearNumeroAr(afinacionTermica.temperaturaAmbienteC, 0)} °C · ${formatearNumeroAr(afinacionTermica.corrienteMaxAdmisibleA, 1)} A (I/I_máx = ${formatearNumeroAr(afinacionTermica.factorCarga * 100, 1)} %)`,
        },
        {
          nombre: 'θ real / γ real',
          valor: `${formatearNumeroAr(afinacionTermica.temperaturaRealConductorC, 1)} °C · ${formatearNumeroAr(afinacionTermica.conductividadRealMporOhmMm2, 2)} m/(Ω·mm²)`,
        },
        {
          nombre: 'Sección afinada',
          valor: `${solucion.n} × ${formatearNumeroAr(afinacionTermica.seccionNormalizadaMm2, afinacionTermica.seccionNormalizadaMm2 % 1 === 0 ? 0 : 1)} mm² (ΔU = ${formatearNumeroAr(afinacionTermica.verificacionFinal.caidaTotalV, 2)} V / ${formatearNumeroAr(afinacionTermica.verificacionFinal.caidaPorcentaje, 2)} %)`,
        },
      ],
      supuestos: [
        'I_máx debe incluir obligatoriamente todos los factores de corrección (temperatura ambiente y agrupamiento).',
        afinacionTermica.permiteReducirSeccion
          ? 'La menor temperatura real permite bajar al escalón comercial inmediato inferior cumpliendo ΔU admisible.'
          : 'No se modifica el escalón comercial respecto al cálculo conservador.',
      ],
    });
  }

  return {
    corrienteEfectivaA,
    potenciaEfectivaW,
    cosPhiEfectivo,
    sinPhiEfectivo,
    caidaAdmisibleV,
    conductividadConservadoraMporOhmMm2: conductividadConservadora,
    temperaturaMaximaAislamientoC,
    usoModeloCompletoConReactancia,
    reactanciaForzadaPorSeccion,
    reactanciaAplicadaOhmPorKm: reactanciaAplicada,
    conductoresPorFase: solucion.n,
    motivoIncrementoParalelo: solucion.motivoIncremento,
    seccionTotalCalculadaMm2: solucion.seccionTotalCalcMm2,
    seccionIndividualCalculadaMm2: solucion.seccionIndividualCalcMm2,
    seccionNormalizadaMm2: solucion.seccionNormalizadaMm2,
    verificacionFinal,
    afinacionTermica,
    advertencias,
    transparencia,
  };
}
