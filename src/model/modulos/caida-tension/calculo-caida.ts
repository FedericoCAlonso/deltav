import { formatearNumeroAr, formatearRangoIntervaloAr } from '../../core/formato.js';
import {
  crearIntervalo,
  dividirIntervalos,
  intervaloSimetrico,
  type Intervalo,
} from '../../core/intervalo.js';
import {
  etiquetaZonaInterpretacion,
  type ConstantesMaterial,
  type EntradaTransparencia,
  type MaterialConductor,
  type UmbralesDecision,
} from '../../core/tipos.js';
import {
  evaluarCompatibilidad,
  type ResultadoInterpretacion,
} from '../lazo-caida/interpretacion.js';
import {
  calcularCaidaIec60364,
  dimensionarSeccionIec60364,
  factorSistemaCaida,
  LIMITE_REACTANCIA_OBLIGATORIA_MM2,
  obtenerConductividadConservadora,
  REACTANCIA_ESTANDAR_OHM_POR_KM,
  resolverCorrienteYPotencia,
  SECCIONES_COMERCIALES_IEC_MM2,
  type ModoEntradaCarga,
  type ParametrosAfinacionTermica,
  type ResultadoDimensionamientoIec,
  type SistemaCaidaTension,
  type TipoAislamiento,
} from './norma-iec60364.js';

export type {
  ModoEntradaCarga,
  ParametrosAfinacionTermica,
  ResultadoAfinacionTermica,
  ResultadoDimensionamientoIec,
  ResultadoVerificacionCaidaIec,
  SistemaCaidaTension,
  TipoAislamiento,
} from './norma-iec60364.js';

/**
 * Modo práctico de uso de la calculadora de Tensión y Corriente en obra.
 * - `calcular`: diseño y dimensionamiento IEC 60364-5-52 / Guía-Anexo-BT 2 sin medición todavía.
 * - `tablero_boca`: contraste midiendo tensión en cabecera y tensión en extremo con carga.
 * - `misma_boca`: contraste estando solo en el extremo (vacío vs carga), con descuento diferencial
 *   opcional de la caída o impedancia aguas arriba en el tablero seccional.
 */
export type ModoCaidaTension = 'calcular' | 'tablero_boca' | 'misma_boca';

/**
 * Forma en que el electricista declara la caída aguas arriba en el tablero seccional (TS)
 * para aislar el tramo `TS → boca` en modo `misma_boca`.
 * - `ninguno`: no se descuenta (la medición incluye toda la cadena red → acometida → LP → montante → TS → circuito).
 * - `delta_v_ts`: se repitió el ensayo vacío vs carga en bornes del TS con la misma corriente (`ΔV_TS` en V).
 * - `impedancia_ts`: se midió la impedancia de lazo `Z_L-N` en el TS con medidor de lazo (en Ω).
 */
export type TipoReferenciaAguasArriba = 'ninguno' | 'delta_v_ts' | 'impedancia_ts';

/**
 * Referencia opcional medida en el tablero seccional (TS) para restar la cadena aguas arriba.
 */
export interface ReferenciaAguasArriba {
  /** Tipo de dato medido en el TS. */
  readonly tipo: TipoReferenciaAguasArriba;
  /** Valor medido: voltios (si `delta_v_ts`) u ohmios (si `impedancia_ts`). */
  readonly valor: number;
}

/**
 * Datos de entrada para calcular, dimensionar según IEC 60364-5-52 y contrastar caída de tensión en obra.
 */
export interface EntradaCaidaTension {
  /** Modo elegido según qué se está haciendo en obra. */
  readonly modo: ModoCaidaTension;
  /** Sistema eléctrico: monofásico CA (220 V), trifásico CA (380 V) o corriente continua (CC). */
  readonly sistema: SistemaCaidaTension;
  /** Tensión nominal de referencia en voltios (de fase en mono/CC, entre fases en trifásico). */
  readonly tensionNominalV: number;
  /** Material del conductor (`cobre` o `aluminio`). */
  readonly material: MaterialConductor;
  /** Constantes físicas configuradas del material (empleadas en contraste de campo). */
  readonly constantesMaterial: ConstantesMaterial;
  /** Aislamiento del conductor para el cálculo normativo (por defecto PVC 70 °C). */
  readonly aislamiento?: TipoAislamiento;
  /** Sección individual de cada conductor activo seleccionado en mm² (`s`). */
  readonly seccionMm2: number;
  /** Cantidad de conductores en paralelo por fase (`n`, por defecto 1). */
  readonly conductoresPorFase?: number;
  /** Largo simple estimado del tramo en metros (`L`). */
  readonly largoM: number;
  /** Margen de incertidumbre del largo en metros (por ejemplo ±5 m cuando va embutido). */
  readonly margenLargoM: number;
  /** Temperatura estimada del cable durante la medición en obra (°C, usada en modos de contraste). */
  readonly temperaturaC: number;
  /** Cómo se ingresa la carga: por corriente `I` (por defecto) o por potencia activa `P`. */
  readonly modoCarga?: ModoEntradaCarga;
  /** Corriente de carga o ensayo en amperios (`I`). */
  readonly corrienteA: number;
  /** Potencia activa de la carga en vatios (`P`), cuando `modoCarga === 'potencia'`. */
  readonly potenciaW?: number;
  /** Factor de potencia cos(φ) en `(0, 1]` (en CC se fija automáticamente en 1). */
  readonly cosPhi: number;
  /** Caída de tensión máxima admisible para dimensionar (%, editable; por defecto 3 %). */
  readonly caidaAdmisiblePorcentaje?: number;
  /** Si es `true`, permite omitir reactancia cuando sea válido (CC o Cu < 35 / Al < 70 mm²). */
  readonly despreciarReactanciaSiPermitido?: boolean;
  /** Reactancia inductiva por unidad de longitud x en Ω/km (por defecto 0,08 Ω/km). */
  readonly reactanciaOhmPorKm?: number;
  /** Indica si los conductores van físicamente separados (advierte que x = 0,08 deja de ser válido). */
  readonly conductoresSeparados?: boolean;
  /** Afinación térmica opcional (θ₀ e I_máx con factores de corrección aplicados). */
  readonly afinacionTermica?: ParametrosAfinacionTermica;
  /** Tensión medida en origen (tablero) o en vacío antes de conectar carga, en voltios. */
  readonly tensionOrigenV?: number;
  /** Tensión medida en extremo con carga aplicada, en voltios. */
  readonly tensionExtremoV?: number;
  /**
   * Segunda lectura opcional de control de deriva de red (en vacío al apagar la carga,
   * o re-chequeo en tablero al volver). Permite cuantificar si la red se movió durante la prueba.
   */
  readonly tensionOrigenDespuesV?: number;
  /**
   * Referencia opcional medida en el tablero seccional (TS) para descontar la caída aguas arriba
   * en modo `misma_boca` y aislar el circuito `TS → boca`.
   */
  readonly referenciaAguasArriba?: ReferenciaAguasArriba;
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
 * Desglose metrológico del contraste con tensión en obra (aguas arriba, tramo, deriva e inversión).
 */
export interface MetrolgiaContrasteCaida {
  /** Diferencia bruta `V_origen - V_extremo` (puede ser negativa si la red subió o hubo desvío de neutro). */
  readonly deltaVBrutaV: number;
  /** Caída atribuida aguas arriba del TS descontada en modo diferencial (0 si no se ingresó). */
  readonly caidaAguasArribaDescontadaV: number;
  /** Indica si el valor contrastado todavía incluye toda la cadena aguas arriba (red/acometida/LP/montante/TS). */
  readonly incluyeCadenaAguasArriba: boolean;
  /** Deriva de tensión de red observada `|V_0_después - V_0_antes|` (null si no se midió segundo control). */
  readonly derivaRedV: number | null;
  /** Indica si la deriva de red supera 0,5 V y compromete la repetibilidad del ensayo. */
  readonly derivaRedSignificativa: boolean;
  /** Indica si `V_extremo > V_origen` (o `ΔV_boca < ΔV_TS` al restar aguas arriba). */
  readonly inversionTensionDetectada: boolean;
  /** Etiqueta física honesta para `ΔV / I`: `R aparente` (si `cos φ ≥ 0,98`) o `Z_ef (R·cosφ + X·sinφ)`. */
  readonly etiquetaImpedanciaAparente: string;
  /** Advertencias metrológicas específicas del ensayo realizado. */
  readonly avisosMetrologicos: readonly string[];
}

/**
 * Resultado completo del escenario Tensión y Corriente (dimensionamiento IEC 60364-5-52,
 * verificación de la sección seleccionada y, si hay lecturas, contraste medido en obra).
 */
export interface ResultadoCaidaTension {
  /** Corriente efectiva usada en el cálculo (A). */
  readonly corrienteEfectivaA: number;
  /** Potencia activa equivalente (W). */
  readonly potenciaEfectivaW: number;
  /** Caída de tensión esperada como intervalo (en V) para la sección `n × s` seleccionada. */
  readonly caidaEsperadaV: Intervalo;
  /** Caída de tensión esperada como porcentaje de U_n (%). */
  readonly caidaEsperadaPorcentaje: Intervalo;
  /** Desglose central: componente resistiva ΔU_R (V) para el largo nominal. */
  readonly caidaResistivaCentralV: number;
  /** Desglose central: componente reactiva ΔU_X (V) para el largo nominal. */
  readonly caidaReactivaCentralV: number;
  /** Resistencia efectiva esperada del lazo activo (en Ω). */
  readonly resistenciaEsperadaOhm: Intervalo;
  /** Tensión estimada al final del tramo partiendo de U_n (en V). */
  readonly tensionFinalEstimadaV: Intervalo;
  /** Indica si la sección seleccionada cumple ΔU admisible (para el largo nominal). */
  readonly seccionSeleccionadaCumpleAdmisible: boolean;
  /** Resultado completo de dimensionamiento mínimo según Guía-Anexo-BT 2 / IEC 60364-5-52. */
  readonly dimensionamiento: ResultadoDimensionamientoIec;
  /** Comparativa rápida con el calibre comercial siguiente (null si ya está en el máximo). */
  readonly alternativaSeccionSuperior: ComparativaSeccionSiguiente | null;
  /** Caída real medida (o neta del tramo tras descontar aguas arriba) como intervalo, si hay tensiones. */
  readonly caidaMedidaV: Intervalo | null;
  /** Caída real medida en porcentaje respecto a V_origen (%). */
  readonly caidaMedidaPorcentaje: number | null;
  /** Resistencia o impedancia proyectada aparente deducida de ΔV / I (en Ω), si I > 0 y sin inversión. */
  readonly resistenciaAparenteOhm: Intervalo | null;
  /** Detalle metrológico del contraste en campo (null en modo solo calcular). */
  readonly metrologiaContraste: MetrolgiaContrasteCaida | null;
  /** Interpretación honesta en 3 zonas comparando medido vs esperado (null en modo solo calcular). */
  readonly interpretacion: ResultadoInterpretacion | null;
  /** Fórmulas, valores sustituidos y supuestos paso a paso. */
  readonly transparencia: readonly EntradaTransparencia[];
}

/**
 * Calcula la caída de tensión esperada y la sección mínima reglamentaria según
 * Guía-Anexo-BT 2 y UNE-HD 60364-5-52 (IEC 60364-5-52), y cuando hay tensiones medidas
 * en obra contrasta con rigor metrológico (control de deriva de red, inversión de tensión
 * y planteo diferencial aguas arriba en TS) si la caída responde al cable declarado.
 * @param entrada Datos del tramo, aislamiento, criterio admisible y mediciones opcionales.
 * @param umbrales Umbrales editables de decisión.
 * @returns Resultado directo listo para mostrar en una sola pantalla.
 */
export function evaluarEscenarioCaida(
  entrada: EntradaCaidaTension,
  umbrales: UmbralesDecision,
): ResultadoCaidaTension {
  const aislamiento: TipoAislamiento = entrada.aislamiento ?? 'pvc_70';
  const modoCarga: ModoEntradaCarga = entrada.modoCarga ?? 'corriente';
  const potenciaW = entrada.potenciaW ?? 0;
  const caidaAdmisiblePct = Math.max(0.1, entrada.caidaAdmisiblePorcentaje ?? 3);
  const nSeleccionado = Math.max(1, Math.round(entrada.conductoresPorFase ?? 1));
  const reactanciaConfig = Math.max(
    0,
    entrada.reactanciaOhmPorKm ?? REACTANCIA_ESTANDAR_OHM_POR_KM,
  );

  const largoMinM = Math.max(0.5, entrada.largoM - Math.abs(entrada.margenLargoM));
  const largoMaxM = Math.max(largoMinM, entrada.largoM + Math.abs(entrada.margenLargoM));

  const { corrienteEfectivaA, potenciaEfectivaW, cosPhiEfectivo } = resolverCorrienteYPotencia(
    entrada.sistema,
    entrada.tensionNominalV,
    modoCarga,
    entrada.corrienteA,
    potenciaW,
    entrada.cosPhi,
  );

  // Dimensionamiento IEC 60364-5-52 / Guía-Anexo-BT 2 para el largo nominal
  const dimensionamiento = dimensionarSeccionIec60364({
    sistema: entrada.sistema,
    tensionNominalV: entrada.tensionNominalV,
    material: entrada.material,
    aislamiento,
    largoM: entrada.largoM,
    modoCarga,
    corrienteA: entrada.corrienteA,
    potenciaW,
    cosPhi: entrada.cosPhi,
    caidaAdmisiblePorcentaje: caidaAdmisiblePct,
    conductoresPorFaseInicial: nSeleccionado,
    despreciarReactanciaSiPermitido: entrada.despreciarReactanciaSiPermitido ?? false,
    reactanciaOhmPorKm: reactanciaConfig,
    conductoresSeparados: entrada.conductoresSeparados ?? false,
    ...(entrada.afinacionTermica ? { afinacionTermica: entrada.afinacionTermica } : {}),
  });

  // Reactancia efectiva para evaluar la sección actualmente seleccionada en pantalla
  const limiteReactancia = LIMITE_REACTANCIA_OBLIGATORIA_MM2[entrada.material];
  const despreciarPermitidoEnSeleccion =
    entrada.sistema === 'continua' ||
    (Boolean(entrada.despreciarReactanciaSiPermitido) && entrada.seccionMm2 < limiteReactancia);
  const xAplicadaSeleccion = despreciarPermitidoEnSeleccion ? 0 : reactanciaConfig;

  // Conductividad:
  // - En diseño (`calcular`): conductividad conservadora IEC 60364-5-52 a θ_máx del aislamiento (70 °C / 90 °C),
  //   o la conductividad real afinada cuando el usuario activa afinación térmica válida.
  // - En contraste de obra (`tablero_boca` / `misma_boca`): conductividad física del cable a su temperatura
  //   estimada durante el ensayo (`temperaturaC - 3` a `temperaturaC + 5 °C`).
  let gammaMin: number;
  let gammaMax: number;
  let gammaCentral: number;

  if (entrada.modo === 'calcular') {
    const gammaUso =
      dimensionamiento.afinacionTermica &&
      !dimensionamiento.afinacionTermica.superaIntensidadAdmisible
        ? dimensionamiento.afinacionTermica.conductividadRealMporOhmMm2
        : obtenerConductividadConservadora(entrada.material, aislamiento);
    gammaMin = gammaUso;
    gammaMax = gammaUso;
    gammaCentral = gammaUso;
  } else {
    const { rho20OhmMm2PorM, alpha20PorC, temperaturaReferenciaC } = entrada.constantesMaterial;
    const rhoMin =
      rho20OhmMm2PorM *
      Math.max(0.2, 1 + alpha20PorC * (entrada.temperaturaC - 3 - temperaturaReferenciaC));
    const rhoMax =
      rho20OhmMm2PorM *
      Math.max(0.2, 1 + alpha20PorC * (entrada.temperaturaC + 5 - temperaturaReferenciaC));
    const rhoCentral =
      rho20OhmMm2PorM *
      Math.max(0.2, 1 + alpha20PorC * (entrada.temperaturaC - temperaturaReferenciaC));
    gammaMin = 1 / rhoMax;
    gammaMax = 1 / rhoMin;
    gammaCentral = 1 / rhoCentral;
  }

  // Caída en cotas mínima (largo mínimo, mayor conductividad) y máxima (largo máximo, menor conductividad)
  const verifMin = calcularCaidaIec60364({
    sistema: entrada.sistema,
    tensionNominalV: entrada.tensionNominalV,
    largoM: largoMinM,
    corrienteA: corrienteEfectivaA,
    cosPhi: cosPhiEfectivo,
    conductividadMporOhmMm2: gammaMax,
    seccionIndividualMm2: entrada.seccionMm2,
    conductoresPorFase: nSeleccionado,
    reactanciaOhmPorKm: xAplicadaSeleccion,
  });

  const verifMax = calcularCaidaIec60364({
    sistema: entrada.sistema,
    tensionNominalV: entrada.tensionNominalV,
    largoM: largoMaxM,
    corrienteA: corrienteEfectivaA,
    cosPhi: cosPhiEfectivo,
    conductividadMporOhmMm2: gammaMin,
    seccionIndividualMm2: entrada.seccionMm2,
    conductoresPorFase: nSeleccionado,
    reactanciaOhmPorKm: xAplicadaSeleccion,
  });

  const verifCentral = calcularCaidaIec60364({
    sistema: entrada.sistema,
    tensionNominalV: entrada.tensionNominalV,
    largoM: entrada.largoM,
    corrienteA: corrienteEfectivaA,
    cosPhi: cosPhiEfectivo,
    conductividadMporOhmMm2: gammaCentral,
    seccionIndividualMm2: entrada.seccionMm2,
    conductoresPorFase: nSeleccionado,
    reactanciaOhmPorKm: xAplicadaSeleccion,
  });

  const caidaEsperadaV = crearIntervalo(verifMin.caidaTotalV, verifMax.caidaTotalV);
  const caidaEsperadaPorcentaje = crearIntervalo(
    verifMin.caidaPorcentaje,
    verifMax.caidaPorcentaje,
  );

  const k = factorSistemaCaida(entrada.sistema);
  const seccionTotalSeleccionada = nSeleccionado * entrada.seccionMm2;
  const rMin = (k * largoMinM) / (gammaMax * seccionTotalSeleccionada);
  const rMax = (k * largoMaxM) / (gammaMin * seccionTotalSeleccionada);
  const resistenciaEsperadaOhm = crearIntervalo(rMin, rMax);

  const tensionFinalEstimadaV = crearIntervalo(
    entrada.tensionNominalV - caidaEsperadaV.max,
    entrada.tensionNominalV - caidaEsperadaV.min,
  );

  const seccionSeleccionadaCumpleAdmisible =
    verifCentral.caidaPorcentaje <= caidaAdmisiblePct + 1e-6;

  // Buscar la sección comercial siguiente para orientar diseño en 1 línea
  const seccionSig = SECCIONES_COMERCIALES_IEC_MM2.find((s) => s > entrada.seccionMm2 + 1e-6);
  let alternativaSeccionSuperior: ComparativaSeccionSiguiente | null = null;
  if (seccionSig !== undefined) {
    const xSig =
      entrada.sistema === 'continua' ||
      (Boolean(entrada.despreciarReactanciaSiPermitido) && seccionSig < limiteReactancia)
        ? 0
        : reactanciaConfig;
    const verifSig = calcularCaidaIec60364({
      sistema: entrada.sistema,
      tensionNominalV: entrada.tensionNominalV,
      largoM: entrada.largoM,
      corrienteA: corrienteEfectivaA,
      cosPhi: cosPhiEfectivo,
      conductividadMporOhmMm2: gammaCentral,
      seccionIndividualMm2: seccionSig,
      conductoresPorFase: nSeleccionado,
      reactanciaOhmPorKm: xSig,
    });
    alternativaSeccionSuperior = {
      seccionSiguienteMm2: seccionSig,
      caidaCentralV: verifSig.caidaTotalV,
      caidaCentralPorcentaje: verifSig.caidaPorcentaje,
    };
  }

  // Si estamos en modo diseño o aún faltan lecturas válidas, devolvemos el cálculo normativo completo
  if (
    entrada.modo === 'calcular' ||
    entrada.tensionOrigenV === undefined ||
    entrada.tensionExtremoV === undefined ||
    entrada.tensionOrigenV <= 0 ||
    entrada.tensionExtremoV <= 0
  ) {
    const transparenciaSeleccion: EntradaTransparencia = {
      titulo: `Verificación de la sección elegida (${nSeleccionado} × ${formatearNumeroAr(entrada.seccionMm2, entrada.seccionMm2 % 1 === 0 ? 0 : 1)} mm²)`,
      formula: 'ΔU = ΔU_R + ΔU_X;  R_lazo = k · L / (γ · S)',
      valoresUsados: [
        {
          nombre: 'Largo [mín; máx]',
          valor: formatearRangoIntervaloAr(crearIntervalo(largoMinM, largoMaxM), 'm', 1),
        },
        {
          nombre: 'ΔU_R / ΔU_X (central)',
          valor: `${formatearNumeroAr(verifCentral.caidaResistivaV, 2)} V + ${formatearNumeroAr(verifCentral.caidaReactivaV, 2)} V = ${formatearNumeroAr(verifCentral.caidaTotalV, 2)} V (${formatearNumeroAr(verifCentral.caidaPorcentaje, 2)} %)`,
        },
        {
          nombre: 'Rango ΔU [mín; máx]',
          valor: `${formatearRangoIntervaloAr(caidaEsperadaV, 'V')} (${formatearRangoIntervaloAr(caidaEsperadaPorcentaje, '%')})`,
        },
      ],
      supuestos: [
        `Conductividad aplicada: γ = ${formatearNumeroAr(gammaCentral, 2)} m/(Ω·mm²).`,
        'Se propaga el margen de incertidumbre del largo (±m) por aritmética de intervalos.',
      ],
    };

    return {
      corrienteEfectivaA,
      potenciaEfectivaW,
      caidaEsperadaV,
      caidaEsperadaPorcentaje,
      caidaResistivaCentralV: verifCentral.caidaResistivaV,
      caidaReactivaCentralV: verifCentral.caidaReactivaV,
      resistenciaEsperadaOhm,
      tensionFinalEstimadaV,
      seccionSeleccionadaCumpleAdmisible,
      dimensionamiento,
      alternativaSeccionSuperior,
      caidaMedidaV: null,
      caidaMedidaPorcentaje: null,
      resistenciaAparenteOhm: null,
      metrologiaContraste: null,
      interpretacion: null,
      transparencia: [...dimensionamiento.transparencia, transparenciaSeleccion],
    };
  }

  // =========================================================================================
  // MODO CONTRASTE EN OBRA (`tablero_boca` o `misma_boca`) — BLINDAJE METROLÓGICO
  // =========================================================================================
  const avisosMetrologicos: string[] = [];

  // 1. Control de deriva de red: V_0 antes vs V_0 después
  let tensionOrigenEfectiva = entrada.tensionOrigenV;
  let derivaRedV: number | null = null;
  let derivaRedSignificativa = false;
  if (entrada.tensionOrigenDespuesV !== undefined && entrada.tensionOrigenDespuesV > 0) {
    derivaRedV = Math.abs(entrada.tensionOrigenDespuesV - entrada.tensionOrigenV);
    tensionOrigenEfectiva = (entrada.tensionOrigenV + entrada.tensionOrigenDespuesV) / 2;
    if (derivaRedV > 0.5) {
      derivaRedSignificativa = true;
      avisosMetrologicos.push(
        `Deriva de red detectada: V₀ varió ${formatearNumeroAr(derivaRedV, 1)} V entre el inicio y el final (${formatearNumeroAr(entrada.tensionOrigenV, 1)} V → ${formatearNumeroAr(entrada.tensionOrigenDespuesV, 1)} V). Repetí 3 ciclos rápidos sin carga / con carga para descartar ascensores o cargas vecinas.`,
      );
    }
  }

  // 2. Diferencia bruta SIN clamp silencioso a cero
  const deltaVBrutaV = tensionOrigenEfectiva - entrada.tensionExtremoV;

  // 3. Planteo diferencial aguas arriba en TS (cuando el electricista midió ΔV_TS o Z_TS)
  const refAguasArriba = entrada.referenciaAguasArriba;
  let caidaAguasArribaDescontadaV = 0;
  let incertidumbreAguasArribaV = 0;
  let descuentoAguasArribaAplicado = false;

  if (
    entrada.modo === 'misma_boca' &&
    refAguasArriba &&
    refAguasArriba.tipo !== 'ninguno' &&
    Number.isFinite(refAguasArriba.valor) &&
    refAguasArriba.valor > 0
  ) {
    descuentoAguasArribaAplicado = true;
    if (refAguasArriba.tipo === 'delta_v_ts') {
      caidaAguasArribaDescontadaV = refAguasArriba.valor;
      incertidumbreAguasArribaV = entrada.incertidumbreVoltimetroV ?? 0.4;
    } else if (refAguasArriba.tipo === 'impedancia_ts') {
      // ΔV_aguas_arriba ≈ Z_L-N(TS) · I (IEC 61557-3 aporta ~15–20 % de incertidumbre operativa en lazo)
      caidaAguasArribaDescontadaV = refAguasArriba.valor * corrienteEfectivaA;
      incertidumbreAguasArribaV = Math.max(0.2, caidaAguasArribaDescontadaV * 0.15);
    }
  }

  const incluyeCadenaAguasArriba = entrada.modo === 'misma_boca' && !descuentoAguasArribaAplicado;
  if (incluyeCadenaAguasArriba) {
    avisosMetrologicos.push(
      'Medición en una sola boca: este ΔV incluye toda la cadena aguas arriba (red/trafo, acometida, LP, montante, TS y circuito). Para aislar el tramo TS → boca, descontá ΔV o Z_L-N medidos en el tablero seccional.',
    );
  }

  // Caída neta atribuible al tramo evaluado
  const deltaVNetaV = deltaVBrutaV - caidaAguasArribaDescontadaV;
  const inversionTensionDetectada = deltaVBrutaV < -0.2 || deltaVNetaV < -0.2;

  // Incertidumbre combinada (voltímetro + deriva de red + resta diferencial si aplica)
  const uVoltBase = entrada.incertidumbreVoltimetroV ?? 0.4;
  const uDeriva = derivaRedV !== null ? derivaRedV / 2 : 0;
  const uCombinadaV = Math.hypot(uVoltBase, uDeriva, incertidumbreAguasArribaV);

  const caidaMedidaV = crearIntervalo(deltaVNetaV - uCombinadaV, deltaVNetaV + uCombinadaV);
  const caidaMedidaPorcentaje = (deltaVNetaV / tensionOrigenEfectiva) * 100;

  const esCargaResistivaPura = entrada.sistema === 'continua' || cosPhiEfectivo >= 0.98;
  const etiquetaImpedanciaAparente = esCargaResistivaPura
    ? 'R aparente (ΔV / I)'
    : 'Z_ef aparente (R·cosφ + X·sinφ)';

  if (!esCargaResistivaPura) {
    avisosMetrologicos.push(
      `Con cos φ = ${formatearNumeroAr(cosPhiEfectivo, 2)}, ΔV / I mide impedancia proyectada (R·cosφ + X·sinφ) y no resistencia pura. Para aislar empalmes/contactos usá una carga resistiva (cos φ ≈ 1).`,
    );
  }

  let resistenciaAparenteOhm: Intervalo | null = null;
  if (!inversionTensionDetectada && corrienteEfectivaA > 0.2) {
    // Incertidumbre típica de pinza amperométrica (~2 % de I + 0,05 A)
    const uCorr = corrienteEfectivaA * 0.02 + 0.05;
    const intCorriente = intervaloSimetrico(
      corrienteEfectivaA,
      Math.min(corrienteEfectivaA * 0.5, uCorr),
    );
    const caidaPositiva = crearIntervalo(
      Math.max(0, caidaMedidaV.min),
      Math.max(0, caidaMedidaV.max),
    );
    resistenciaAparenteOhm = dividirIntervalos(caidaPositiva, intCorriente);
  }

  // Interpretación honesta: si hubo inversión (V_extremo > V_origen o ΔV_boca < ΔV_TS),
  // NUNCA enmascarar como 0 V compatible -> marcar `no_concluyente` con hipótesis físicas concretas
  let interpretacion: ResultadoInterpretacion;
  if (inversionTensionDetectada) {
    avisosMetrologicos.push(
      deltaVBrutaV < -0.2
        ? `Tensión más alta en extremo/carga (${formatearNumeroAr(entrada.tensionExtremoV, 1)} V) que en origen/vacío (${formatearNumeroAr(tensionOrigenEfectiva, 1)} V): no se recorta a 0 V porque acusa variación de red, desplazamiento de neutro o inversión de lecturas.`
        : `La caída descontada en el TS (${formatearNumeroAr(caidaAguasArribaDescontadaV, 2)} V) supera la caída medida en la boca (${formatearNumeroAr(deltaVBrutaV, 2)} V): las dos mediciones no ocurrieron bajo la misma tensión de red o corriente.`,
    );
    interpretacion = {
      zona: 'no_concluyente',
      etiquetaZona: etiquetaZonaInterpretacion('no_concluyente'),
      resumen:
        deltaVBrutaV < -0.2
          ? `Lectura invertida (ΔV = ${formatearNumeroAr(deltaVBrutaV, 1)} V): la tensión medida con carga/extremo supera a la de origen/vacío.`
          : `Resta diferencial negativa (ΔV_tramo = ${formatearNumeroAr(deltaVNetaV, 1)} V): la caída aguas arriba ingresada supera la caída medida en la boca.`,
      esperadoConMargen: caidaEsperadaV,
      sugerenciaMejora:
        'Repetir 3 ciclos rápidos sin carga / con carga verificando que V₀ vuelva al mismo valor (±0,2 V) y que la corriente I sea estable.',
      hipotesis: [
        {
          titulo: 'Fluctuación de red o corte de otra carga del edificio durante la medición',
          explicacion:
            'Si se apagó un ascensor, bomba o aire acondicionado entre ambas lecturas, la tensión de la montante puede subir 2–5 V y enmascarar la caída real.',
          siguienteMedicion:
            'Cargar V₀ después de desconectar la carga para cuantificar la deriva de red y repetir en ciclos rápidos de 5 segundos.',
        },
        {
          titulo: 'Desplazamiento de neutro en montante trifásica',
          explicacion:
            'En edificios trifásicos con neutro compartido o flojo, cambios de carga en las otras dos fases pueden elevar la tensión fase-neutro de tu fase.',
          siguienteMedicion:
            'Medir las tres tensiones L1-N, L2-N y L3-N en el tablero y verificar si hay asimetría o fluctuación sincronizada.',
        },
        {
          titulo: 'Lecturas V₁ / V₂ intercambiadas o corriente distinta entre TS y boca',
          explicacion:
            'Un intercambio al tipear V₁ y V₂ o usar una corriente distinta en el ensayo del tablero invierte el signo de ΔV.',
          siguienteMedicion:
            'Confirmar que V₁ corresponde a tablero/vacío y V₂ a boca con carga a la misma corriente I.',
        },
      ],
      transparencia: {
        titulo: 'Detección de inversión de tensión en contraste de obra',
        formula: 'ΔV_bruta = V₁ - V₂;  ΔV_tramo = ΔV_bruta - ΔV_aguas_arriba',
        valoresUsados: [
          {
            nombre: 'V₁ (origen/vacío)',
            valor: `${formatearNumeroAr(tensionOrigenEfectiva, 1)} V`,
          },
          {
            nombre: 'V₂ (extremo/carga)',
            valor: `${formatearNumeroAr(entrada.tensionExtremoV, 1)} V`,
          },
          {
            nombre: 'ΔV bruta / neta',
            valor: `${formatearNumeroAr(deltaVBrutaV, 2)} V / ${formatearNumeroAr(deltaVNetaV, 2)} V`,
          },
        ],
        supuestos: [
          'Nunca se recorta una caída negativa a 0 V para evitar falsos veredictos de compatibilidad.',
        ],
      },
    };
  } else {
    const interpretacionBase = evaluarCompatibilidad(caidaMedidaV, caidaEsperadaV, umbrales, {
      nombreMagnitud: descuentoAguasArribaAplicado
        ? 'Caída diferencial aislada del tramo TS → boca'
        : entrada.modo === 'misma_boca'
          ? 'Caída total medida en la boca (incluye cadena aguas arriba)'
          : 'Caída medida entre tablero y boca',
      unidad: 'V',
      esResistencia: true,
    });

    const hipotesisExtra = [];
    if (derivaRedSignificativa && derivaRedV !== null) {
      hipotesisExtra.push({
        titulo: `Deriva de red de ${formatearNumeroAr(derivaRedV, 1)} V durante el ensayo`,
        explicacion:
          'La tensión de referencia sin carga cambió entre el inicio y el final, ensanchando la incertidumbre de ΔV.',
        siguienteMedicion:
          'Repetir en 3 ciclos cortos (5 s) y descartar la toma si V₀ no repite dentro de ±0,2 V.',
      });
    }
    if (incluyeCadenaAguasArriba && interpretacionBase.zona === 'claramente_fuera') {
      hipotesisExtra.push({
        titulo: 'Aporte de la cadena aguas arriba (red, acometida, LP, montante o TS)',
        explicacion:
          'Al medir vacío vs carga en una sola boca sin descontar el TS, la caída incluye toda la red hasta la cabecera del circuito.',
        siguienteMedicion:
          'Medir ΔV en bornes del TS con la misma carga (o Z_L-N con medidor de lazo en el TS) y cargarlo en «Descontar aguas arriba» para aislar el circuito.',
      });
    }

    interpretacion =
      hipotesisExtra.length > 0
        ? {
            ...interpretacionBase,
            hipotesis: [...hipotesisExtra, ...interpretacionBase.hipotesis],
          }
        : interpretacionBase;
  }

  const metrologiaContraste: MetrolgiaContrasteCaida = {
    deltaVBrutaV,
    caidaAguasArribaDescontadaV,
    incluyeCadenaAguasArriba,
    derivaRedV,
    derivaRedSignificativa,
    inversionTensionDetectada,
    etiquetaImpedanciaAparente,
    avisosMetrologicos,
  };

  const transparenciaContraste: EntradaTransparencia = {
    titulo: descuentoAguasArribaAplicado
      ? 'Contraste diferencial de caída de tensión (TS → boca)'
      : 'Contraste de caída de tensión medida bajo carga',
    formula: descuentoAguasArribaAplicado
      ? 'ΔV_tramo = (V_boca,0 - V_boca,c) - ΔV_TS;  Z_ef = ΔV_tramo / I'
      : 'ΔV_med = V₁ - V₂;  Z_ef = ΔV_med / I',
    valoresUsados: [
      {
        nombre: 'V₁ / V₂',
        valor: `${formatearNumeroAr(entrada.tensionOrigenV, 1)} V / ${formatearNumeroAr(entrada.tensionExtremoV, 1)} V${entrada.tensionOrigenDespuesV !== undefined ? ` (V₀ después: ${formatearNumeroAr(entrada.tensionOrigenDespuesV, 1)} V)` : ''}`,
      },
      ...(descuentoAguasArribaAplicado
        ? [
            {
              nombre: 'Aguas arriba descontado (TS)',
              valor: `${formatearNumeroAr(caidaAguasArribaDescontadaV, 2)} V (±${formatearNumeroAr(incertidumbreAguasArribaV, 2)} V)`,
            },
          ]
        : []),
      {
        nombre: descuentoAguasArribaAplicado ? 'ΔV aislada del tramo' : 'ΔV medida',
        valor: `${formatearRangoIntervaloAr(caidaMedidaV, 'V')} (${formatearNumeroAr(caidaMedidaPorcentaje, 2)} %)`,
      },
      {
        nombre: 'ΔV esperada en ensayo',
        valor: `${formatearRangoIntervaloAr(caidaEsperadaV, 'V')} (a ${formatearNumeroAr(entrada.temperaturaC, 0)} °C [-3; +5 °C], γ ≈ ${formatearNumeroAr(gammaCentral, 2)} m/(Ω·mm²))`,
      },
      {
        nombre: etiquetaImpedanciaAparente,
        valor: resistenciaAparenteOhm
          ? formatearRangoIntervaloAr(resistenciaAparenteOhm, 'Ω')
          : inversionTensionDetectada
            ? 'No aplicable por inversión de lecturas'
            : 'Requiere I > 0,2 A',
      },
    ],
    supuestos: [
      descuentoAguasArribaAplicado
        ? 'Se resta la caída/impedancia aguas arriba del TS para aislar únicamente el tramo TS → boca (incluyendo bornes de ITM y tomacorriente).'
        : entrada.modo === 'misma_boca'
          ? 'Sin descuento en TS: la lectura incluye red, acometida, LP, montante, TS y circuito.'
          : 'Ambas tensiones corresponden al mismo estado de carga; conviene verificar que la red no derivó entre la medición en tablero y la boca.',
      'En contraste de campo se usa la temperatura física estimada del cable durante la prueba, no la máxima del aislamiento.',
    ],
  };

  return {
    corrienteEfectivaA,
    potenciaEfectivaW,
    caidaEsperadaV,
    caidaEsperadaPorcentaje,
    caidaResistivaCentralV: verifCentral.caidaResistivaV,
    caidaReactivaCentralV: verifCentral.caidaReactivaV,
    resistenciaEsperadaOhm,
    tensionFinalEstimadaV,
    seccionSeleccionadaCumpleAdmisible,
    dimensionamiento,
    alternativaSeccionSuperior,
    caidaMedidaV,
    caidaMedidaPorcentaje,
    resistenciaAparenteOhm,
    metrologiaContraste,
    interpretacion,
    transparencia: [transparenciaContraste, ...dimensionamiento.transparencia],
  };
}
