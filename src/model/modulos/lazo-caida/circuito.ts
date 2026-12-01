import { formatearNumeroAr, formatearRangoIntervaloAr } from '../../core/formato.js';
import {
  crearIntervalo,
  dividirIntervalos,
  escalarIntervalo,
  intervaloPuntual,
  multiplicarIntervalos,
  sumarIntervalos,
  type Intervalo,
} from '../../core/intervalo.js';
import {
  CONSTANTES_MATERIAL_DEFECTO,
  type ConstantesMaterial,
  type EntradaTransparencia,
  type IdConductor,
  type MaterialConductor,
  type ParConductores,
  type SistemaElectrico,
} from '../../core/tipos.js';

/**
 * Parámetros de entrada del circuito para estimar resistencia de lazo y caída de tensión esperadas.
 * Las secciones de fase, neutro y tierra son tres entradas completamente independientes.
 */
export interface ParametrosCircuito {
  /** Monofásico (220 V por defecto) o trifásico (380 V entre líneas por defecto). */
  readonly sistema: SistemaElectrico;
  /** Tensión nominal del sistema en voltios (L-N en monofásico, L-L en trifásico). */
  readonly tensionNominalV: number;
  /** Material conductor seleccionado. */
  readonly material: MaterialConductor;
  /** Constantes físicas configurables del material. */
  readonly constantesMaterial: ConstantesMaterial;
  /** Sección nominal del conductor de fase (o fases) en mm². */
  readonly seccionFaseMm2: number;
  /** Sección nominal del conductor de neutro en mm² (entrada independiente). */
  readonly seccionNeutroMm2: number;
  /** Sección nominal del conductor de protección / tierra en mm² (entrada independiente). */
  readonly seccionTierraMm2: number;
  /** Cota inferior del largo estimado del circuito en metros. */
  readonly largoMinM: number;
  /** Cota superior del largo estimado del circuito en metros. */
  readonly largoMaxM: number;
  /** Cota inferior de temperatura ambiente/conductor estimada en °C. */
  readonly temperaturaMinC: number;
  /** Cota superior de temperatura ambiente/conductor estimada en °C. */
  readonly temperaturaMaxC: number;
  /** Corriente de carga o ensayo para estimar caída de tensión en amperios. */
  readonly corrienteA: number;
  /** Factor de potencia cos(φ) en `(0, 1]` (por defecto 1,0). */
  readonly cosPhi: number;
  /** Tolerancia relativa opcional de la sección real en % (por defecto 0 %). */
  readonly toleranciaSeccionPorcentaje: number;
}

/**
 * Resistencias individuales esperadas por tipo de conductor (en Ω), expresadas como intervalos.
 */
export interface ResistenciasPorConductor {
  /** Resistencia esperada de un conductor de fase (ida). */
  readonly fase: Intervalo;
  /** Resistencia esperada del conductor de neutro. */
  readonly neutro: Intervalo;
  /** Resistencia esperada del conductor de protección (tierra PE). */
  readonly tierra: Intervalo;
}

/**
 * Resistencia esperada de lazo (ida y vuelta) y caída de tensión en un régimen térmico dado.
 */
export interface BloqueCalculoTermico {
  /** Resistencia individual por conductor (fase, neutro, tierra) en Ω. */
  readonly porConductor: ResistenciasPorConductor;
  /** Resistencia de lazo esperada fase-neutro (R_F + R_N) en Ω. */
  readonly lazoFaseNeutroOhm: Intervalo;
  /** Resistencia de lazo esperada fase-tierra (R_F + R_PE) en Ω. */
  readonly lazoFaseTierraOhm: Intervalo;
  /** Resistencia de lazo esperada neutro-tierra (R_N + R_PE) en Ω. */
  readonly lazoNeutroTierraOhm: Intervalo;
  /** Resistencia de lazo esperada fase-fase (2·R_F), relevante en trifásico, en Ω. */
  readonly lazoFaseFaseOhm: Intervalo;
  /** Caída de tensión esperada en voltios (V) para la corriente ingresada. */
  readonly caidaTensionV: Intervalo;
  /** Caída de tensión porcentual respecto a la tensión nominal (%). */
  readonly caidaTensionPorcentaje: Intervalo;
}

/**
 * Resultado completo del cálculo esperado del circuito, con y sin corrección por temperatura,
 * avisos técnicos y panel de transparencia.
 */
export interface ResultadoCircuitoEsperado {
  /** Bloque calculado a temperatura de referencia (20 °C), sin corrección térmica. */
  readonly sinCorreccionTemperatura: BloqueCalculoTermico;
  /** Bloque calculado con corrección por el intervalo de temperatura ambiente ingresado. */
  readonly conCorreccionTemperatura: BloqueCalculoTermico;
  /** Factor térmico `[1 + α(T_min - T_ref), 1 + α(T_max - T_ref)]`. */
  readonly factorTemperatura: Intervalo;
  /** Indica si la sección de tierra ingresada es menor que la de fase o neutro. */
  readonly tierraMenorQueActivos: boolean;
  /** Lista de avisos técnicos y recordatorios de seguridad/alcance. */
  readonly avisos: readonly string[];
  /** Entradas estructuradas para el panel de transparencia. */
  readonly transparencia: readonly EntradaTransparencia[];
}

/**
 * Crea un circuito inicial representativo de obra en CABA/AMBA (2,5 mm² Cu, 220 V, monofásico).
 * @returns Parámetros iniciales editables.
 */
export function crearParametrosCircuitoIniciales(): ParametrosCircuito {
  return {
    sistema: 'monofasico',
    tensionNominalV: 220,
    material: 'cobre',
    constantesMaterial: CONSTANTES_MATERIAL_DEFECTO.cobre,
    seccionFaseMm2: 2.5,
    seccionNeutroMm2: 2.5,
    seccionTierraMm2: 2.5,
    largoMinM: 25,
    largoMaxM: 35,
    temperaturaMinC: 20,
    temperaturaMaxC: 30,
    corrienteA: 10,
    cosPhi: 1.0,
    toleranciaSeccionPorcentaje: 0,
  };
}

/**
 * Valida que los parámetros físicos del circuito estén dentro de rangos matemáticamente válidos.
 * @param params Parámetros del circuito a validar.
 * @returns Lista de mensajes de error (vacía si es válido).
 */
export function validarParametrosCircuito(params: ParametrosCircuito): readonly string[] {
  const errores: string[] = [];
  if (!Number.isFinite(params.tensionNominalV) || params.tensionNominalV <= 0) {
    errores.push('La tensión nominal debe ser mayor que 0 V.');
  }
  if (!Number.isFinite(params.seccionFaseMm2) || params.seccionFaseMm2 <= 0) {
    errores.push('La sección de fase debe ser mayor que 0 mm².');
  }
  if (!Number.isFinite(params.seccionNeutroMm2) || params.seccionNeutroMm2 <= 0) {
    errores.push('La sección de neutro debe ser mayor que 0 mm².');
  }
  if (!Number.isFinite(params.seccionTierraMm2) || params.seccionTierraMm2 <= 0) {
    errores.push('La sección de tierra debe ser mayor que 0 mm².');
  }
  if (
    !Number.isFinite(params.largoMinM) ||
    !Number.isFinite(params.largoMaxM) ||
    params.largoMinM <= 0 ||
    params.largoMaxM <= 0
  ) {
    errores.push('El rango de largo debe contener valores mayores que 0 m.');
  }
  if (params.largoMinM > params.largoMaxM) {
    errores.push('El largo mínimo no puede superar al largo máximo.');
  }
  if (!Number.isFinite(params.temperaturaMinC) || !Number.isFinite(params.temperaturaMaxC)) {
    errores.push('La temperatura ambiente debe ser un número finito.');
  }
  if (params.temperaturaMinC > params.temperaturaMaxC) {
    errores.push('La temperatura mínima no puede superar a la máxima.');
  }
  if (!Number.isFinite(params.corrienteA) || params.corrienteA < 0) {
    errores.push('La corriente debe ser mayor o igual a 0 A.');
  }
  if (!Number.isFinite(params.cosPhi) || params.cosPhi <= 0 || params.cosPhi > 1) {
    errores.push('El factor de potencia cos(φ) debe estar entre 0 y 1.');
  }
  if (
    !Number.isFinite(params.constantesMaterial.rho20OhmMm2PorM) ||
    params.constantesMaterial.rho20OhmMm2PorM <= 0
  ) {
    errores.push('La resistividad del material debe ser mayor que cero.');
  }
  if (
    !Number.isFinite(params.toleranciaSeccionPorcentaje) ||
    params.toleranciaSeccionPorcentaje < 0 ||
    params.toleranciaSeccionPorcentaje >= 50
  ) {
    errores.push('La tolerancia de sección debe estar entre 0 % y 50 %.');
  }
  return errores;
}

/**
 * Construye el intervalo de resistencia de un único conductor a partir de ρ, L, S y factor térmico.
 */
function calcularResistenciaConductor(
  rhoIntervalo: Intervalo,
  largoIntervalo: Intervalo,
  seccionMm2: number,
  toleranciaSeccionPorcentaje: number,
  factorTemp: Intervalo,
): Intervalo {
  const fracTol = toleranciaSeccionPorcentaje / 100;
  const seccionIntervalo = crearIntervalo(seccionMm2 * (1 - fracTol), seccionMm2 * (1 + fracTol));
  const resistenciaBase = dividirIntervalos(
    multiplicarIntervalos(rhoIntervalo, largoIntervalo),
    seccionIntervalo,
  );
  return multiplicarIntervalos(resistenciaBase, factorTemp);
}

/**
 * Calcula un bloque completo (resistencias individuales, lazos y caída de tensión)
 * para un factor térmico dado.
 */
function calcularBloqueTermico(
  params: ParametrosCircuito,
  rhoIntervalo: Intervalo,
  largoIntervalo: Intervalo,
  factorTemp: Intervalo,
): BloqueCalculoTermico {
  const fase = calcularResistenciaConductor(
    rhoIntervalo,
    largoIntervalo,
    params.seccionFaseMm2,
    params.toleranciaSeccionPorcentaje,
    factorTemp,
  );
  const neutro = calcularResistenciaConductor(
    rhoIntervalo,
    largoIntervalo,
    params.seccionNeutroMm2,
    params.toleranciaSeccionPorcentaje,
    factorTemp,
  );
  const tierra = calcularResistenciaConductor(
    rhoIntervalo,
    largoIntervalo,
    params.seccionTierraMm2,
    params.toleranciaSeccionPorcentaje,
    factorTemp,
  );

  const lazoFaseNeutroOhm = sumarIntervalos(fase, neutro);
  const lazoFaseTierraOhm = sumarIntervalos(fase, tierra);
  const lazoNeutroTierraOhm = sumarIntervalos(neutro, tierra);
  const lazoFaseFaseOhm = escalarIntervalo(fase, 2);

  // Caída de tensión resistiva:
  // Monofásico: ΔV = I · (R_F + R_N) · cos(φ)
  // Trifásico equilibrado línea-línea: ΔV = √3 · I · R_F · cos(φ)
  const caidaTensionV =
    params.sistema === 'monofasico'
      ? escalarIntervalo(lazoFaseNeutroOhm, params.corrienteA * params.cosPhi)
      : escalarIntervalo(fase, Math.sqrt(3) * params.corrienteA * params.cosPhi);

  const caidaTensionPorcentaje = escalarIntervalo(caidaTensionV, 100 / params.tensionNominalV);

  return {
    porConductor: { fase, neutro, tierra },
    lazoFaseNeutroOhm,
    lazoFaseTierraOhm,
    lazoNeutroTierraOhm,
    lazoFaseFaseOhm,
    caidaTensionV,
    caidaTensionPorcentaje,
  };
}

/**
 * Calcula las resistencias esperadas por conductor, resistencias de lazo (ida y vuelta)
 * y caída de tensión esperada como intervalos, con y sin corrección por temperatura.
 * @param params Parámetros del circuito.
 * @returns Resultado estructurado con intervalos, avisos y transparencia.
 */
export function calcularCircuitoEsperado(params: ParametrosCircuito): ResultadoCircuitoEsperado {
  const errores = validarParametrosCircuito(params);
  if (errores.length > 0) {
    throw new RangeError(errores.join(' '));
  }

  const { rho20OhmMm2PorM, alpha20PorC, temperaturaReferenciaC, toleranciaRhoPorcentaje } =
    params.constantesMaterial;

  const fracRho = Math.max(0, toleranciaRhoPorcentaje) / 100;
  const rhoIntervalo = crearIntervalo(
    rho20OhmMm2PorM * (1 - fracRho),
    rho20OhmMm2PorM * (1 + fracRho),
  );
  const largoIntervalo = crearIntervalo(params.largoMinM, params.largoMaxM);

  const fMin = 1 + alpha20PorC * (params.temperaturaMinC - temperaturaReferenciaC);
  const fMax = 1 + alpha20PorC * (params.temperaturaMaxC - temperaturaReferenciaC);
  if (fMin <= 0 || fMax <= 0) {
    throw new RangeError('El factor térmico calculado no puede ser menor o igual a cero.');
  }
  const factorTemperatura = crearIntervalo(fMin, fMax);

  const sinCorreccionTemperatura = calcularBloqueTermico(
    params,
    rhoIntervalo,
    largoIntervalo,
    intervaloPuntual(1),
  );
  const conCorreccionTemperatura = calcularBloqueTermico(
    params,
    rhoIntervalo,
    largoIntervalo,
    factorTemperatura,
  );

  const tierraMenorQueActivos =
    params.seccionTierraMm2 < params.seccionFaseMm2 ||
    params.seccionTierraMm2 < params.seccionNeutroMm2;

  const avisos: string[] = [];
  if (tierraMenorQueActivos) {
    avisos.push(
      `La sección de tierra (${formatearNumeroAr(params.seccionTierraMm2, 1)} mm²) es menor que la de conductores activos (fase ${formatearNumeroAr(params.seccionFaseMm2, 1)} mm², neutro ${formatearNumeroAr(params.seccionNeutroMm2, 1)} mm²). Verificá el criterio de sección mínima de PE en tu ejemplar de AEA 90364.`,
    );
  }
  if (params.seccionFaseMm2 >= 16) {
    avisos.push(
      'Para secciones de 16 mm² o mayores, la reactancia inductiva del cable puede aportar a la caída de tensión; el modelo v1 calcula la componente resistiva.',
    );
  }
  avisos.push(
    'Planificación de medición: este cálculo orienta la medición en obra, pero no reemplaza ni concluye ensayos de seguridad (aislación, continuidad de PE ni disparo de protecciones).',
  );

  const transparencia: EntradaTransparencia[] = [
    {
      titulo: 'Resistencia esperada por conductor',
      formula: 'R_i(T) = (ρ_20 · L / S_i) · [1 + α_20 · (T - T_ref)]',
      valoresUsados: [
        {
          nombre: 'Material / ρ_20',
          valor: `${params.material} · ${formatearNumeroAr(rho20OhmMm2PorM, 4)} Ω·mm²/m`,
        },
        {
          nombre: 'α_20 / T_ref',
          valor: `${formatearNumeroAr(alpha20PorC, 5)} °C⁻¹ · ${formatearNumeroAr(temperaturaReferenciaC, 0)} °C`,
        },
        { nombre: 'Largo [mín; máx]', valor: formatearRangoIntervaloAr(largoIntervalo, 'm', 1) },
        {
          nombre: 'Temperatura [mín; máx]',
          valor: formatearRangoIntervaloAr(
            crearIntervalo(params.temperaturaMinC, params.temperaturaMaxC),
            '°C',
            1,
          ),
        },
        {
          nombre: 'Secciones F / N / PE',
          valor: `${formatearNumeroAr(params.seccionFaseMm2, 1)} / ${formatearNumeroAr(params.seccionNeutroMm2, 1)} / ${formatearNumeroAr(params.seccionTierraMm2, 1)} mm²`,
        },
        { nombre: 'Factor térmico', valor: formatearRangoIntervaloAr(factorTemperatura, '', 3) },
      ],
      supuestos: [
        params.constantesMaterial.fuente,
        'Aritmética estricta de intervalos sobre el rango de largo y temperatura.',
        params.toleranciaSeccionPorcentaje > 0
          ? `Se propaga una tolerancia de sección de ±${formatearNumeroAr(params.toleranciaSeccionPorcentaje, 1)} %.`
          : 'Sección nominal exacta sin tolerancia adicional (configurable).',
      ],
    },
    {
      titulo: 'Caída de tensión esperada',
      formula:
        params.sistema === 'monofasico'
          ? 'ΔV = I · (R_F + R_N) · cos(φ);  ΔV% = 100 · ΔV / U_n'
          : 'ΔV_LL = √3 · I · R_F · cos(φ);  ΔV% = 100 · ΔV_LL / U_n',
      valoresUsados: [
        {
          nombre: 'Sistema / U_n',
          valor: `${params.sistema === 'monofasico' ? 'Monofásico' : 'Trifásico'} · ${formatearNumeroAr(params.tensionNominalV, 0)} V`,
        },
        {
          nombre: 'Corriente / cos(φ)',
          valor: `${formatearNumeroAr(params.corrienteA, 2)} A · ${formatearNumeroAr(params.cosPhi, 2)}`,
        },
        {
          nombre: 'ΔV sin temp.',
          valor: `${formatearRangoIntervaloAr(sinCorreccionTemperatura.caidaTensionV, 'V')} (${formatearRangoIntervaloAr(sinCorreccionTemperatura.caidaTensionPorcentaje, '%')})`,
        },
        {
          nombre: 'ΔV con temp.',
          valor: `${formatearRangoIntervaloAr(conCorreccionTemperatura.caidaTensionV, 'V')} (${formatearRangoIntervaloAr(conCorreccionTemperatura.caidaTensionPorcentaje, '%')})`,
        },
      ],
      supuestos: [
        'Componente puramente resistiva (reactancia despreciada en v1).',
        params.sistema === 'trifasico'
          ? 'Carga trifásica equilibrada en las tres fases.'
          : 'Circuito monofásico con retorno íntegro por el conductor neutro.',
      ],
    },
  ];

  return {
    sinCorreccionTemperatura,
    conCorreccionTemperatura,
    factorTemperatura,
    tierraMenorQueActivos,
    avisos,
    transparencia,
  };
}

/**
 * Devuelve la resistencia esperada individual de cualquier identificador de conductor (`L`, `L1`..`L3`, `N`, `PE`).
 * @param bloque Bloque térmico (con o sin corrección de temperatura).
 * @param conductor Identificador del conductor.
 * @returns Intervalo de resistencia esperada en ohmios.
 */
export function resistenciaEsperadaConductor(
  bloque: BloqueCalculoTermico,
  conductor: IdConductor,
): Intervalo {
  if (conductor === 'N') return bloque.porConductor.neutro;
  if (conductor === 'PE') return bloque.porConductor.tierra;
  return bloque.porConductor.fase;
}

/**
 * Devuelve la resistencia de lazo esperada (ida + vuelta) para cualquier par de conductores elegido.
 * @param bloque Bloque térmico calculado.
 * @param par Par de conductores seleccionados (por ejemplo `L1-L2`, `L-N`, `N-PE`).
 * @returns Intervalo de resistencia de lazo esperada en ohmios.
 */
export function resistenciaEsperadaPar(
  bloque: BloqueCalculoTermico,
  par: ParConductores,
): Intervalo {
  return sumarIntervalos(
    resistenciaEsperadaConductor(bloque, par.a),
    resistenciaEsperadaConductor(bloque, par.b),
  );
}

/**
 * Devuelve la sección nominal configurada en el circuito para un identificador de conductor dado.
 * @param params Parámetros del circuito.
 * @param conductor Identificador del conductor.
 * @returns Sección en mm².
 */
export function seccionDeConductor(params: ParametrosCircuito, conductor: IdConductor): number {
  if (conductor === 'N') return params.seccionNeutroMm2;
  if (conductor === 'PE') return params.seccionTierraMm2;
  return params.seccionFaseMm2;
}
