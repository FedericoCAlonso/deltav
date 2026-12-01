import { formatearNumeroAr, formatearRangoIntervaloAr } from '../../core/formato.js';
import {
  centroIntervalo,
  crearIntervalo,
  dividirIntervalos,
  escalarIntervalo,
  intersectarIntervalos,
  intervaloPuntual,
  intervaloSimetrico,
  multiplicarIntervalos,
  sumarIntervalos,
  type Intervalo,
} from '../../core/intervalo.js';
import {
  etiquetaZonaInterpretacion,
  type EntradaTransparencia,
  type HipotesisMedicion,
  type UmbralesDecision,
  type ZonaInterpretacion,
} from '../../core/tipos.js';
import { calcularCircuitoEsperado, type ParametrosCircuito } from './circuito.js';
import { evaluarCompatibilidad, type ResultadoInterpretacion } from './interpretacion.js';

/**
 * Resultado del control de coherencia de relación R_PE / R_F frente a S_F / S_PE.
 * Esta relación es independiente del largo y de la temperatura cuando comparten material y canalización.
 */
export interface ResultadoRelacionTierraFase {
  /** Relación medida como intervalo (o null si R_F incluye valores <= 0). */
  readonly relacionMedida: Intervalo | null;
  /** Relación teórica S_F / S_PE con banda de tolerancia configurable. */
  readonly relacionEsperada: Intervalo;
  /** Interpretación honesta en tres zonas. */
  readonly interpretacion: ResultadoInterpretacion;
}

/**
 * Resultado de comparar la resistencia despejada de fase contra la de neutro.
 */
export interface ResultadoSimetriaFaseNeutro {
  /** Indica si fase y neutro tienen igual sección nominal. */
  readonly igualSeccion: boolean;
  /** Cociente medido R_F / R_N como intervalo (o null si R_N incluye <= 0). */
  readonly relacionMedida: Intervalo | null;
  /** Cociente esperado S_N / S_F (1,0 cuando tienen igual sección). */
  readonly relacionEsperada: Intervalo;
  /** Interpretación honesta en tres zonas. */
  readonly interpretacion: ResultadoInterpretacion;
}

/**
 * Estimación del largo real del circuito a partir de las resistencias despejadas de fase y neutro.
 */
export interface ResultadoEstimacionLargo {
  /** Largo estimado a partir de R_F (en m). */
  readonly largoDesdeFaseM: Intervalo;
  /** Largo estimado a partir de R_N (en m). */
  readonly largoDesdeNeutroM: Intervalo;
  /** Largo combinado (intersección si ambos son consistentes, o envolvente si difieren). */
  readonly largoCombinadoM: Intervalo;
  /** Indica si las estimaciones de fase y neutro se solapan entre sí. */
  readonly faseYNeutroConsistentes: boolean;
  /** Comparación del largo combinado contra el rango [L_min, L_max] declarado. */
  readonly interpretacion: ResultadoInterpretacion;
  /** Registro para el panel de transparencia. */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Modo de ingreso de distancias para la verificación de linealidad multi-punto.
 */
export type ModoDistanciaRecorrido = 'acumulada' | 'incremental';

/**
 * Punto medido a lo largo del recorrido físico del circuito.
 */
export interface PuntoRecorrido {
  /** Identificador estable del punto. */
  readonly id: string;
  /** Etiqueta de obra (por ejemplo «Boca 1 — Living», «Boca 2 — Cocina»). */
  readonly etiqueta: string;
  /** Modo en que se ingresa la distancia: acumulada desde tablero o tramo incremental. */
  readonly modoDistancia: ModoDistanciaRecorrido;
  /** Cota inferior de distancia en metros. */
  readonly distanciaMinM: number;
  /** Cota superior de distancia en metros. */
  readonly distanciaMaxM: number;
  /** Resistencia de lazo medida en ese punto (en Ω). */
  readonly resistenciaOhm: number;
  /** Incertidumbre expandida (±Ω) de la medición en ese punto. */
  readonly incertidumbreOhm: number;
}

/**
 * Punto convertido a distancia acumulada desde el tablero con su residuo respecto a la recta.
 */
export interface PuntoRecorridoEvaluado {
  /** Identificador del punto original. */
  readonly id: string;
  /** Etiqueta del punto. */
  readonly etiqueta: string;
  /** Distancia acumulada resultante desde el tablero (en m). */
  readonly distanciaAcumuladaM: Intervalo;
  /** Resistencia medida como intervalo (en Ω). */
  readonly resistenciaOhm: Intervalo;
  /** Valor predicho por la recta de regresión (en Ω). */
  readonly predichaOhm: number;
  /** Residuo (medida - predicha) en Ω. */
  readonly residuoOhm: number;
  /** Marca si este tramo presenta un salto compatible con empalme o contacto resistivo. */
  readonly saltoSospechoso: boolean;
}

/**
 * Resultado del análisis de linealidad de la resistencia en varios puntos del recorrido.
 */
export interface ResultadoLinealidadRecorrido {
  /** Puntos ordenados y normalizados a distancia acumulada desde tablero. */
  readonly puntosEvaluados: readonly PuntoRecorridoEvaluado[];
  /** Pendiente estimada de la recta (Ω/m). */
  readonly pendienteOhmPorM: number;
  /** Ordenada al origen R_0 (Ω), indicadora de resistencia fija en cabecera/tablero. */
  readonly ordenadaOrigenOhm: number;
  /** Coeficiente de determinación R² (0 a 1). */
  readonly r2: number;
  /** Zona de interpretación de la linealidad. */
  readonly zona: ZonaInterpretacion;
  /** Etiqueta legible de la zona. */
  readonly etiquetaZona: string;
  /** Resumen honesto del comportamiento observado a lo largo del recorrido. */
  readonly resumen: string;
  /** Hipótesis y próximas mediciones sugeridas. */
  readonly hipotesis: readonly HipotesisMedicion[];
  /** Detalle transparente de la regresión lineal. */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Evalúa la relación adimensional `R_PE / R_F` frente a `S_F / S_PE`,
 * que cancela largo y temperatura cuando ambos conductores comparten material y canalización.
 * @param rPe Resistencia despejada de tierra (intervalo en Ω).
 * @param rFase Resistencia despejada de fase (intervalo en Ω).
 * @param seccionFaseMm2 Sección declarada de fase (mm²).
 * @param seccionTierraMm2 Sección declarada de tierra (mm²).
 * @param umbrales Umbrales editables de decisión.
 * @returns Resultado del control de coherencia independiente del largo.
 */
export function evaluarRelacionTierraFase(
  rPe: Intervalo,
  rFase: Intervalo,
  seccionFaseMm2: number,
  seccionTierraMm2: number,
  umbrales: UmbralesDecision,
): ResultadoRelacionTierraFase {
  const teorica = seccionFaseMm2 / seccionTierraMm2;
  const tol = teorica * (Math.max(0, umbrales.toleranciaRelacionTierraFasePorcentaje) / 100);
  const relacionEsperada = intervaloSimetrico(teorica, tol);

  if (rFase.min <= 0 || rPe.min < 0) {
    const fallback: ResultadoInterpretacion = {
      zona: 'no_concluyente',
      etiquetaZona: etiquetaZonaInterpretacion('no_concluyente'),
      resumen:
        'Relación R_PE / R_F no concluyente porque el intervalo despejado de fase incluye valores ≤ 0 Ω.',
      esperadoConMargen: relacionEsperada,
      sugerenciaMejora:
        'Reducir la dispersión de contacto y verificar el cero del instrumento antes de calcular el cociente R_PE / R_F.',
      hipotesis: [
        {
          titulo: 'Incertidumbre demasiado alta respecto a la resistencia de fase',
          explicacion: 'Dividir por un intervalo que cruza el cero impide acotar el cociente.',
          siguienteMedicion:
            'Repetir las 3 mediciones con al menos 5 reposiciones y confirmar calibración del puente.',
        },
      ],
      transparencia: {
        titulo: 'Relación R_PE / R_F vs S_F / S_PE',
        formula: 'R_PE / R_F ≈ S_F / S_PE (independiente del largo L y de T)',
        valoresUsados: [
          { nombre: 'S_F / S_PE', valor: formatearNumeroAr(teorica, 2) },
          { nombre: 'R_F despejada', valor: formatearRangoIntervaloAr(rFase, 'Ω') },
          { nombre: 'R_PE despejada', valor: formatearRangoIntervaloAr(rPe, 'Ω') },
        ],
        supuestos: ['Requiere R_F estrictamente positiva para acotar el cociente de intervalos.'],
      },
    };
    return {
      relacionMedida: null,
      relacionEsperada,
      interpretacion: fallback,
    };
  }

  const relacionMedida = dividirIntervalos(rPe, rFase);
  const umbralesSinMargenExtra: UmbralesDecision = {
    ...umbrales,
    margenCompatibilidadPorcentaje: 0,
    margenCompatibilidadAbsolutoOhm: 0,
  };

  const interpretacion = evaluarCompatibilidad(
    relacionMedida,
    relacionEsperada,
    umbralesSinMargenExtra,
    {
      nombreMagnitud: 'Relación R_PE / R_F (independiente del largo)',
      unidad: '',
      esResistencia: false,
    },
  );

  return {
    relacionMedida,
    relacionEsperada,
    interpretacion,
  };
}

/**
 * Compara la resistencia despejada de fase y de neutro (particularmente útil cuando `S_F = S_N`).
 * @param rFase Resistencia despejada de fase (en Ω).
 * @param rNeutro Resistencia despejada de neutro (en Ω).
 * @param seccionFaseMm2 Sección de fase (mm²).
 * @param seccionNeutroMm2 Sección de neutro (mm²).
 * @param umbrales Umbrales editables.
 * @returns Resultado de simetría fase-neutro.
 */
export function evaluarSimetriaFaseNeutro(
  rFase: Intervalo,
  rNeutro: Intervalo,
  seccionFaseMm2: number,
  seccionNeutroMm2: number,
  umbrales: UmbralesDecision,
): ResultadoSimetriaFaseNeutro {
  const igualSeccion = Math.abs(seccionFaseMm2 - seccionNeutroMm2) < 1e-9;
  const teorica = seccionNeutroMm2 / seccionFaseMm2;
  const tol = teorica * (Math.max(0, umbrales.toleranciaSimetriaFaseNeutroPorcentaje) / 100);
  const relacionEsperada = intervaloSimetrico(teorica, tol);

  if (rNeutro.min <= 0 || rFase.min < 0) {
    const interpretacion: ResultadoInterpretacion = {
      zona: 'no_concluyente',
      etiquetaZona: etiquetaZonaInterpretacion('no_concluyente'),
      resumen:
        'Comparación Fase vs Neutro no concluyente porque el intervalo despejado de neutro alcanza valores ≤ 0 Ω.',
      esperadoConMargen: relacionEsperada,
      sugerenciaMejora:
        'Aumentar repeticiones en los pares que involucran al neutro y revisar el cero en 2 hilos.',
      hipotesis: [
        {
          titulo: 'Ruido de medición en el despeje del neutro',
          explicacion: 'El cociente R_F / R_N no puede acotarse cuando R_N incluye cero.',
          siguienteMedicion: 'Repetir lecturas L-N y N-PE verificando firmeza de la conexión.',
        },
      ],
      transparencia: {
        titulo: 'Comparación Fase vs Neutro',
        formula: 'R_F / R_N ≈ S_N / S_F (= 1 cuando S_F = S_N)',
        valoresUsados: [
          { nombre: 'S_N / S_F', valor: formatearNumeroAr(teorica, 2) },
          { nombre: 'R_F', valor: formatearRangoIntervaloAr(rFase, 'Ω') },
          { nombre: 'R_N', valor: formatearRangoIntervaloAr(rNeutro, 'Ω') },
        ],
        supuestos: ['Requiere R_N estrictamente positiva.'],
      },
    };
    return {
      igualSeccion,
      relacionMedida: null,
      relacionEsperada,
      interpretacion,
    };
  }

  const relacionMedida = dividirIntervalos(rFase, rNeutro);
  const interpretacion = evaluarCompatibilidad(
    relacionMedida,
    relacionEsperada,
    { ...umbrales, margenCompatibilidadPorcentaje: 0, margenCompatibilidadAbsolutoOhm: 0 },
    {
      nombreMagnitud: igualSeccion
        ? 'Simetría Fase vs Neutro (igual sección)'
        : 'Relación Fase vs Neutro (secciones distintas)',
      unidad: '',
      esResistencia: false,
    },
  );

  return {
    igualSeccion,
    relacionMedida,
    relacionEsperada,
    interpretacion,
  };
}

/**
 * Estima el largo real del circuito en metros despejando `L = R · S / (ρ_20 · f_T)`
 * de forma independiente para fase y neutro, y lo compara contra `[L_min, L_max]`.
 * @param rFase Resistencia despejada de fase (en Ω).
 * @param rNeutro Resistencia despejada de neutro (en Ω).
 * @param params Parámetros del circuito (secciones, material, temperatura, largo declarado).
 * @param umbrales Umbrales de decisión.
 * @returns Intervalos de largo estimado e interpretación frente al rango declarado.
 */
export function estimarLargoDesdeConductores(
  rFase: Intervalo,
  rNeutro: Intervalo,
  params: ParametrosCircuito,
  umbrales: UmbralesDecision,
): ResultadoEstimacionLargo {
  const esperado = calcularCircuitoEsperado(params);
  const fracRho = Math.max(0, params.constantesMaterial.toleranciaRhoPorcentaje) / 100;
  const rho20 = crearIntervalo(
    params.constantesMaterial.rho20OhmMm2PorM * (1 - fracRho),
    params.constantesMaterial.rho20OhmMm2PorM * (1 + fracRho),
  );
  const rhoEfectivo = multiplicarIntervalos(rho20, esperado.factorTemperatura);

  const fracSec = Math.max(0, params.toleranciaSeccionPorcentaje) / 100;
  const sF = crearIntervalo(
    params.seccionFaseMm2 * (1 - fracSec),
    params.seccionFaseMm2 * (1 + fracSec),
  );
  const sN = crearIntervalo(
    params.seccionNeutroMm2 * (1 - fracSec),
    params.seccionNeutroMm2 * (1 + fracSec),
  );

  const rFPos = crearIntervalo(Math.max(0, rFase.min), Math.max(0, rFase.max));
  const rNPos = crearIntervalo(Math.max(0, rNeutro.min), Math.max(0, rNeutro.max));

  const largoDesdeFaseM = dividirIntervalos(multiplicarIntervalos(rFPos, sF), rhoEfectivo);
  const largoDesdeNeutroM = dividirIntervalos(multiplicarIntervalos(rNPos, sN), rhoEfectivo);

  const interseccion = intersectarIntervalos(largoDesdeFaseM, largoDesdeNeutroM);
  const faseYNeutroConsistentes = interseccion !== null;
  const largoCombinadoM =
    interseccion ??
    crearIntervalo(
      Math.min(largoDesdeFaseM.min, largoDesdeNeutroM.min),
      Math.max(largoDesdeFaseM.max, largoDesdeNeutroM.max),
    );

  const largoDeclarado = crearIntervalo(params.largoMinM, params.largoMaxM);
  const interpretacion = evaluarCompatibilidad(largoCombinadoM, largoDeclarado, umbrales, {
    nombreMagnitud: 'Largo estimado desde Fase y Neutro',
    unidad: 'm',
    esResistencia: false,
  });

  const transparencia: EntradaTransparencia = {
    titulo: 'Estimación del largo real desde R_F y R_N',
    formula: 'L_F = R_F · S_F / [ρ_20 · f(T)];  L_N = R_N · S_N / [ρ_20 · f(T)]',
    valoresUsados: [
      { nombre: 'Largo desde Fase', valor: formatearRangoIntervaloAr(largoDesdeFaseM, 'm', 1) },
      { nombre: 'Largo desde Neutro', valor: formatearRangoIntervaloAr(largoDesdeNeutroM, 'm', 1) },
      { nombre: 'Largo combinado', valor: formatearRangoIntervaloAr(largoCombinadoM, 'm', 1) },
      { nombre: 'Largo declarado', valor: formatearRangoIntervaloAr(largoDeclarado, 'm', 1) },
    ],
    supuestos: [
      'Asume sección uniforme a lo largo de todo el tendido y ausencia de resistencias concentradas en empalmes.',
      faseYNeutroConsistentes
        ? 'Las estimaciones de fase y neutro se solapan; se toma su intersección como rango combinado.'
        : 'Fase y neutro arrojan largos disjuntos: podría haber un empalme resistivo o sección distinta en uno de los dos conductores.',
    ],
  };

  return {
    largoDesdeFaseM,
    largoDesdeNeutroM,
    largoCombinadoM,
    faseYNeutroConsistentes,
    interpretacion,
    transparencia,
  };
}

/**
 * Convierte una lista de puntos de recorrido (en modo acumulado o incremental) a distancias
 * acumuladas desde el tablero y evalúa la linealidad `R(x) = R_0 + m · x`.
 * @param puntos Lista de puntos medidos (mínimo 2; recomendado 3 o más para evaluar R²).
 * @param pendienteEsperadaOhmPorM Pendiente esperada de lazo (por ejemplo `(ρ/S_F + ρ/S_N)·f_T`) en Ω/m.
 * @param umbrales Umbrales editables de linealidad y salto residual.
 * @returns Análisis de linealidad, pendiente, ordenada al origen y detección de saltos por tramo.
 */
export function analizarLinealidadRecorrido(
  puntos: readonly PuntoRecorrido[],
  pendienteEsperadaOhmPorM: Intervalo,
  umbrales: UmbralesDecision,
): ResultadoLinealidadRecorrido {
  if (puntos.length < 2) {
    throw new RangeError('Se necesitan al menos 2 puntos del recorrido para evaluar linealidad.');
  }

  // Paso 1: normalizar distancias acumuladas propagando intervalos en tramos incrementales
  let acumulado = intervaloPuntual(0);
  const normalizados: Array<{
    readonly punto: PuntoRecorrido;
    readonly distAcum: Intervalo;
    readonly xCentro: number;
    readonly rIntervalo: Intervalo;
  }> = [];

  for (const punto of puntos) {
    const distEntrada = crearIntervalo(punto.distanciaMinM, punto.distanciaMaxM);
    if (distEntrada.min < 0) {
      throw new RangeError('Las distancias no pueden ser negativas.');
    }
    const distAcum =
      punto.modoDistancia === 'incremental' ? sumarIntervalos(acumulado, distEntrada) : distEntrada;
    acumulado = distAcum;
    normalizados.push({
      punto,
      distAcum,
      xCentro: centroIntervalo(distAcum),
      rIntervalo: intervaloSimetrico(punto.resistenciaOhm, punto.incertidumbreOhm),
    });
  }

  // Ordenar por distancia acumulada creciente
  normalizados.sort((a, b) => a.xCentro - b.xCentro);

  // Paso 2: regresión lineal por mínimos cuadrados R(x) = R_0 + m · x
  const n = normalizados.length;
  const mediaX = normalizados.reduce((acc, p) => acc + p.xCentro, 0) / n;
  const mediaY = normalizados.reduce((acc, p) => acc + p.punto.resistenciaOhm, 0) / n;

  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const item of normalizados) {
    const dx = item.xCentro - mediaX;
    const dy = item.punto.resistenciaOhm - mediaY;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }

  if (sxx <= 0) {
    throw new RangeError('Los puntos deben tener distancias distintas entre sí.');
  }

  const pendienteOhmPorM = sxy / sxx;
  const ordenadaOrigenOhm = mediaY - pendienteOhmPorM * mediaX;

  let sse = 0;
  const puntosEvaluados: PuntoRecorridoEvaluado[] = normalizados.map((item) => {
    const predichaOhm = ordenadaOrigenOhm + pendienteOhmPorM * item.xCentro;
    const residuoOhm = item.punto.resistenciaOhm - predichaOhm;
    sse += residuoOhm * residuoOhm;
    const saltoSospechoso =
      Math.abs(residuoOhm) >
      Math.max(umbrales.saltoResidualLinealidadOhm, item.punto.incertidumbreOhm);
    return {
      id: item.punto.id,
      etiqueta: item.punto.etiqueta,
      distanciaAcumuladaM: item.distAcum,
      resistenciaOhm: item.rIntervalo,
      predichaOhm,
      residuoOhm,
      saltoSospechoso,
    };
  });

  const r2 = syy > 0 ? Math.max(0, Math.min(1, 1 - sse / syy)) : 1;

  // Evaluación honesta en 3 zonas
  const haySaltos = puntosEvaluados.some((p) => p.saltoSospechoso);
  const pendienteDentroEsperada =
    pendienteOhmPorM >=
      pendienteEsperadaOhmPorM.min * (1 - umbrales.margenCompatibilidadPorcentaje / 100) &&
    pendienteOhmPorM <=
      pendienteEsperadaOhmPorM.max * (1 + umbrales.margenCompatibilidadPorcentaje / 100);

  let zona: ZonaInterpretacion;
  if (n < 3) {
    zona = 'no_concluyente';
  } else if (r2 >= umbrales.r2MinimoLinealidad && !haySaltos && pendienteDentroEsperada) {
    zona = 'compatible';
  } else if (r2 < umbrales.r2MinimoLinealidad - 0.1 || haySaltos || pendienteOhmPorM <= 0) {
    zona = 'claramente_fuera';
  } else {
    zona = 'no_concluyente';
  }

  const etiquetaZona = etiquetaZonaInterpretacion(zona);
  const hipotesis: HipotesisMedicion[] = [];

  if (n < 3) {
    hipotesis.push({
      titulo: 'Solo dos puntos medidos (una recta siempre ajusta exacto)',
      explicacion:
        'Con 2 puntos no se puede distinguir entre pendiente uniforme y un salto localizado.',
      siguienteMedicion:
        'Agregar al menos una tercera boca intermedia del mismo circuito para evaluar R² y residuos.',
    });
  }
  if (haySaltos) {
    const sospechosos = puntosEvaluados
      .filter((p) => p.saltoSospechoso)
      .map((p) => p.etiqueta)
      .join(', ');
    hipotesis.push({
      titulo: `Desvío localizado respecto a la recta en: ${sospechosos}`,
      explicacion:
        'Un escalón en la curva R(x) es compatible con un empalme flojo, bornera sulfatada o cambio de sección en ese tramo.',
      siguienteMedicion:
        'Inspeccionar las cajas de derivación inmediatamente anteriores al punto con salto y repetir la medición aguas arriba y aguas abajo del empalme.',
    });
  }
  if (ordenadaOrigenOhm > umbrales.saltoResidualLinealidadOhm) {
    hipotesis.push({
      titulo: `Ordenada al origen elevada (R₀ ≈ ${formatearNumeroAr(ordenadaOrigenOhm, 3)} Ω)`,
      explicacion:
        'Una resistencia fija en x = 0 es compatible con resistencia de contacto en la cabecera del tablero, interruptor o ajuste de cero.',
      siguienteMedicion:
        'Medir directamente en los bornes de salida del interruptor termomagnético y re-verificar el ajuste de cero del instrumento.',
    });
  }
  if (!pendienteDentroEsperada) {
    hipotesis.push({
      titulo: 'Pendiente observada distinta de la esperada para la sección declarada',
      explicacion: `La pendiente ajustada (${formatearNumeroAr(pendienteOhmPorM, 4)} Ω/m) difiere de la esperada (${formatearRangoIntervaloAr(pendienteEsperadaOhmPorM, 'Ω/m', 4)}).`,
      siguienteMedicion:
        'Verificar si la sección instalada coincide con la declarada o si las distancias reales del recorrido difieren de las estimadas.',
    });
  }
  if (hipotesis.length === 0) {
    hipotesis.push({
      titulo: 'Crecimiento compatible con tendido uniforme',
      explicacion: `Pendiente ${formatearNumeroAr(pendienteOhmPorM, 4)} Ω/m y R² = ${formatearNumeroAr(r2, 3)} sin saltos anómalos detectados.`,
      siguienteMedicion:
        'Si se busca confirmar el extremo final del circuito, agregar una lectura en la boca más alejada.',
    });
  }

  const resumen =
    zona === 'compatible'
      ? `Linealidad compatible con recorrido uniforme: pendiente ${formatearNumeroAr(pendienteOhmPorM, 4)} Ω/m, R₀ = ${formatearNumeroAr(ordenadaOrigenOhm, 3)} Ω y R² = ${formatearNumeroAr(r2, 3)}.`
      : zona === 'no_concluyente'
        ? `Linealidad no concluyente (${n} puntos, R² = ${formatearNumeroAr(r2, 3)}, pendiente ${formatearNumeroAr(pendienteOhmPorM, 4)} Ω/m).`
        : `Linealidad no compatible con recorrido uniforme (R² = ${formatearNumeroAr(r2, 3)}, pendiente ${formatearNumeroAr(pendienteOhmPorM, 4)} Ω/m, R₀ = ${formatearNumeroAr(ordenadaOrigenOhm, 3)} Ω).`;

  const transparencia: EntradaTransparencia = {
    titulo: 'Análisis de linealidad R(x) en el recorrido',
    formula: 'R(x) = R₀ + m · x  (mínimos cuadrados sobre distancia acumulada)',
    valoresUsados: [
      { nombre: 'Cantidad de puntos', valor: String(n) },
      { nombre: 'Pendiente ajustada (m)', valor: `${formatearNumeroAr(pendienteOhmPorM, 4)} Ω/m` },
      {
        nombre: 'Pendiente esperada',
        valor: formatearRangoIntervaloAr(pendienteEsperadaOhmPorM, 'Ω/m', 4),
      },
      { nombre: 'Ordenada al origen (R₀)', valor: `${formatearNumeroAr(ordenadaOrigenOhm, 3)} Ω` },
      { nombre: 'R²', valor: formatearNumeroAr(r2, 4) },
      { nombre: 'Zona', valor: etiquetaZona },
    ],
    supuestos: [
      'Los puntos en modo incremental se acumulan secuencialmente propagando sus rangos de tramo.',
      'El ajuste utiliza el centro de cada rango de distancia; un error grande en las distancias puede distorsionar la pendiente aparente.',
    ],
  };

  return {
    puntosEvaluados,
    pendienteOhmPorM,
    ordenadaOrigenOhm,
    r2,
    zona,
    etiquetaZona,
    resumen,
    hipotesis,
    transparencia,
  };
}

/**
 * Calcula la pendiente esperada de resistencia de lazo (Ω/m) para un par de conductores,
 * útil para alimentar `analizarLinealidadRecorrido`.
 * @param params Parámetros del circuito.
 * @param seccionA Sección del primer conductor del par medido (mm²).
 * @param seccionB Sección del segundo conductor del par medido (mm²).
 * @returns Intervalo de pendiente esperada en Ω/m (con corrección térmica).
 */
export function pendienteEsperadaLazoOhmPorM(
  params: ParametrosCircuito,
  seccionA: number,
  seccionB: number,
): Intervalo {
  const esperado = calcularCircuitoEsperado(params);
  const rho = params.constantesMaterial.rho20OhmMm2PorM;
  const base = rho * (1 / seccionA + 1 / seccionB);
  return escalarIntervalo(esperado.factorTemperatura, base);
}
