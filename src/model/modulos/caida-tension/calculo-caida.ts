import { formatearNumeroAr, formatearRangoIntervaloAr } from '../../core/formato.js';
import {
  crearIntervalo,
  dividirIntervalos,
  intervaloSimetrico,
  type Intervalo,
} from '../../core/intervalo.js';
import {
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
 * - `misma_boca`: contraste estando solo en el extremo (tensión en vacío vs tensión con carga conocida).
 */
export type ModoCaidaTension = 'calcular' | 'tablero_boca' | 'misma_boca';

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
  /** Caída real medida (V_origen - V_extremo) como intervalo, si se ingresaron tensiones. */
  readonly caidaMedidaV: Intervalo | null;
  /** Caída real medida en porcentaje respecto a V_origen (%). */
  readonly caidaMedidaPorcentaje: number | null;
  /** Resistencia aparente real deducida de ΔV / I (en Ω), si I > 0. */
  readonly resistenciaAparenteOhm: Intervalo | null;
  /** Interpretación honesta en 3 zonas comparando medido vs esperado (null en modo solo calcular). */
  readonly interpretacion: ResultadoInterpretacion | null;
  /** Fórmulas, valores sustituidos y supuestos paso a paso. */
  readonly transparencia: readonly EntradaTransparencia[];
}

/**
 * Calcula la caída de tensión esperada y la sección mínima reglamentaria según
 * Guía-Anexo-BT 2 y UNE-HD 60364-5-52 (IEC 60364-5-52), y cuando hay tensiones medidas
 * en obra contrasta si la caída y la resistencia aparente responden al cable declarado.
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
      interpretacion: null,
      transparencia: [...dimensionamiento.transparencia, transparenciaSeleccion],
    };
  }

  // Modo contraste en obra (`tablero_boca` o `misma_boca`)
  const deltaVCentral = Math.max(0, entrada.tensionOrigenV - entrada.tensionExtremoV);
  const uVolt = entrada.incertidumbreVoltimetroV ?? 0.4;
  const caidaMedidaV = crearIntervalo(Math.max(0, deltaVCentral - uVolt), deltaVCentral + uVolt);
  const caidaMedidaPorcentaje = (deltaVCentral / entrada.tensionOrigenV) * 100;

  let resistenciaAparenteOhm: Intervalo | null = null;
  if (corrienteEfectivaA > 0.2) {
    // Incertidumbre típica de pinza amperométrica (~2 % de I + 0,05 A)
    const uCorr = corrienteEfectivaA * 0.02 + 0.05;
    const intCorriente = intervaloSimetrico(
      corrienteEfectivaA,
      Math.min(corrienteEfectivaA * 0.5, uCorr),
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
        nombre: 'ΔV esperada en ensayo',
        valor: `${formatearRangoIntervaloAr(caidaEsperadaV, 'V')} (a ${formatearNumeroAr(entrada.temperaturaC, 0)} °C [-3; +5 °C], γ ≈ ${formatearNumeroAr(gammaCentral, 2)} m/(Ω·mm²))`,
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
    interpretacion,
    transparencia: [transparenciaContraste, ...dimensionamiento.transparencia],
  };
}
