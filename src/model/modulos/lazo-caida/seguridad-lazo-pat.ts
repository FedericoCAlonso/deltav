import { formatearNumeroAr, formatearRangoIntervaloAr } from '../../core/formato.js';
import { crearIntervalo, type Intervalo } from '../../core/intervalo.js';
import {
  etiquetaZonaInterpretacion,
  type EntradaTransparencia,
  type HipotesisMedicion,
  type UmbralesDecision,
  type ZonaInterpretacion,
} from '../../core/tipos.js';
import { evaluarCompatibilidad, type ResultadoInterpretacion } from './interpretacion.js';

/**
 * Tensión límite de contacto convencional U_L (V) según IEC 60364-4-41 / AEA 90364:
 * - 50 V: ambientes secos normales.
 * - 24 V: ambientes húmedos, mojados o de obra.
 */
export type TensionLimiteContactoV = 24 | 50;

/**
 * Sensibilidad nominal del diferencial de cabecera o circuito para esquema TT (mA).
 */
export type SensibilidadTtMa = 10 | 30 | 100 | 300 | 500;

/**
 * Instrumento empleado para relevar puesta a tierra en esquema TT.
 * - `telurimetro_3p`: telurímetro de 3 picas (método de caída de potencial / 62 %, IEC 61557-5).
 * - `lazo_zs_notrip`: medidor de impedancia de lazo L–PE en servicio con modo No-Trip (IEC 61557-3,
 *   cota superior conservadora de R_A porque suma red + trafo + fase + PE + R_B).
 */
export type InstrumentoPatTt = 'telurimetro_3p' | 'lazo_zs_notrip';

/**
 * Entrada para verificación de puesta a tierra en esquema TT (`R_A · I_Δn ≤ U_L`).
 */
export interface EntradaPatTt {
  /** Valor medido en Ω (`R_A` con telurímetro o `Z_s(L-PE)` con medidor de lazo). */
  readonly valorMedidoOhm: number;
  /** Instrumento con el que se obtuvo la lectura. */
  readonly instrumento: InstrumentoPatTt;
  /** Sensibilidad nominal del diferencial que protege la instalación (mA). */
  readonly sensibilidadDiferencialMa: SensibilidadTtMa;
  /** Tensión límite de contacto U_L adoptada (24 V húmedo/obra o 50 V seco). */
  readonly tensionLimiteContactoV: TensionLimiteContactoV;
  /**
   * Valor máximo local de referencia editable (Ω) según criterio del profesional / AEA 90364 / SRT 900/15.
   * Si es `null`, evalúa únicamente la condición física `R_A · I_Δn ≤ U_L`.
   */
  readonly limiteLocalMaximoOhm: number | null;
  /** Indica si el usuario confirmó el límite local contra su ejemplar vigente de AEA 90364. */
  readonly limiteVerificadoUsuario: boolean;
}

/**
 * Resultado completo de la verificación de puesta a tierra en esquema TT.
 */
export interface ResultadoPatTt {
  /** Intervalo expandido del valor medido propagando incertidumbre operativa IEC 61557. */
  readonly valorIntervaloOhm: Intervalo;
  /** Máxima resistencia admisible por condición física `U_L / I_Δn` (Ω). */
  readonly rMaxPorDiferencialOhm: number;
  /** Límite efectivo aplicado: `min(U_L / I_Δn, límite local editable)` (Ω). */
  readonly limiteEfectivoOhm: number;
  /** Tensión de contacto estimada al circular `I_Δn`: `U_c = R_A · I_Δn` (V). */
  readonly tensionContactoEstimadaV: Intervalo;
  /** Margen operativo recomendado IEC 61557-3 (`2/3` del límite para lazo `Z_s`). */
  readonly limiteConMargenOperativoOhm: number;
  /** Clasificación honesta en 3 zonas. */
  readonly zona: ZonaInterpretacion;
  /** Etiqueta legible de la zona. */
  readonly etiquetaZona: string;
  /** Resumen en español llano. */
  readonly resumen: string;
  /** Hipótesis y próxima medición discriminante. */
  readonly hipotesis: readonly HipotesisMedicion[];
  /** Fórmulas, valores y supuestos para el panel «Cuentas». */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Entrada para el contraste diferencial de impedancia de lazo con tensión (`Z_s` Tablero vs Boca)
 * según IEC 61557-3 e IEC 60364-4-41.
 */
export interface EntradaLazoDiferencialZs {
  /** Impedancia de lazo medida en cabecera del tablero seccional `Z_TS` (Ω). */
  readonly zTableroOhm: number;
  /** Impedancia de lazo medida en la boca `Z_boca` sobre el mismo par (Ω). */
  readonly zBocaOhm: number;
  /** Resistencia esperada del tramo `TS → boca` calculada por sección, largo y temperatura (Ω). */
  readonly esperadoTramoOhm: Intervalo;
  /** Tensión nominal fase-neutro/tierra `U_0` (V, por defecto 220 V). */
  readonly tensionFaseV: number;
  /** Indica si se midió con modo No-Trip (mayor incertidumbre operativa por corriente reducida ~15 mA). */
  readonly modoNoTrip: boolean;
}

/**
 * Resultado del contraste diferencial `ΔZ_tramo = Z_boca - Z_TS`.
 */
export interface ResultadoLazoDiferencialZs {
  /** Diferencia bruta `Z_boca - Z_TS` (Ω), puede ser negativa si hubo ruido o inversión. */
  readonly deltaZBrutoOhm: number;
  /** Intervalo expandido de la impedancia aislada del tramo `TS → boca` (Ω). */
  readonly deltaZTramoOhm: Intervalo;
  /** Corriente presunta de falla/cortocircuito mínima estimada en la boca (`0,95 · U_0 / Z_boca`, en A). */
  readonly corrienteFallaPresuntaBocaA: number;
  /** Corriente presunta de falla/cortocircuito mínima estimada en el tablero (`0,95 · U_0 / Z_TS`, en A). */
  readonly corrienteFallaPresuntaTableroA: number;
  /** Indica si `Z_boca < Z_TS` más allá de la resolución (alerta de ruido No-Trip o lazo paralelo). */
  readonly inversionDetectada: boolean;
  /** Interpretación honesta en 3 zonas del tramo aislado frente al cable declarado. */
  readonly interpretacion: ResultadoInterpretacion;
  /** Transparencia paso a paso. */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Evalúa una medición de puesta a tierra en esquema TT (`R_A` con telurímetro o cota `Z_s` con medidor de lazo)
 * frente a `R_A · I_Δn ≤ U_L` (IEC 60364-4-41) y al límite local editable (a verificar AEA 90364 / SRT 900/15).
 */
export function evaluarPatEsquemaTt(entrada: EntradaPatTt): ResultadoPatTt {
  const valor = Math.max(0, entrada.valorMedidoOhm);
  const iDeltaA = entrada.sensibilidadDiferencialMa / 1000;
  const rMaxPorDiferencialOhm = entrada.tensionLimiteContactoV / iDeltaA;
  const limiteLocal =
    entrada.limiteLocalMaximoOhm !== null && entrada.limiteLocalMaximoOhm > 0
      ? entrada.limiteLocalMaximoOhm
      : null;
  const limiteEfectivoOhm =
    limiteLocal !== null ? Math.min(rMaxPorDiferencialOhm, limiteLocal) : rMaxPorDiferencialOhm;

  // Incertidumbre operativa según instrumento (IEC 61557-5 telurímetro vs IEC 61557-3 lazo No-Trip)
  const uOhm =
    entrada.instrumento === 'telurimetro_3p'
      ? Math.max(0.2, valor * 0.1)
      : Math.max(0.3, valor * 0.2);

  const valorIntervaloOhm = crearIntervalo(Math.max(0, valor - uOhm), valor + uOhm);
  const tensionContactoEstimadaV = crearIntervalo(
    valorIntervaloOhm.min * iDeltaA,
    valorIntervaloOhm.max * iDeltaA,
  );
  // Margen operativo IEC 61557-3 (2/3 del límite cuando se estima con lazo en servicio)
  const factorOperativo = entrada.instrumento === 'lazo_zs_notrip' ? 2 / 3 : 0.85;
  const limiteConMargenOperativoOhm = limiteEfectivoOhm * factorOperativo;

  let zona: ZonaInterpretacion;
  const hipotesis: HipotesisMedicion[] = [];

  if (valorIntervaloOhm.max <= limiteConMargenOperativoOhm) {
    zona = 'compatible';
    hipotesis.push({
      titulo:
        entrada.instrumento === 'lazo_zs_notrip'
          ? 'Cota superior Z_s(L–PE) compatible con el límite de esquema TT'
          : 'Resistencia de puesta a tierra compatible con el límite configurado',
      explicacion: `Con ${formatearRangoIntervaloAr(valorIntervaloOhm, 'Ω', 1)} y diferencial de ${entrada.sensibilidadDiferencialMa} mA, la tensión de contacto a I_Δn queda en ${formatearRangoIntervaloAr(tensionContactoEstimadaV, 'V', 2)} (≤ ${entrada.tensionLimiteContactoV} V) y por debajo del margen operativo (${formatearNumeroAr(limiteConMargenOperativoOhm, 1)} Ω).`,
      siguienteMedicion:
        entrada.instrumento === 'lazo_zs_notrip'
          ? 'Recordá que Z_s incluye la red y el neutro de la distribuidora; para protocolo formal (SRT 900/15) confirmar con telurímetro de 3 picas y ensayar tiempos del diferencial.'
          : 'Verificar continuidad del conductor PE desde la barra principal hasta las masas y bocas más alejadas (IEC 61557-4) y tiempos del diferencial.',
    });
  } else if (valorIntervaloOhm.min > limiteEfectivoOhm) {
    zona = 'claramente_fuera';
    hipotesis.push({
      titulo:
        valor > rMaxPorDiferencialOhm
          ? `Supera la condición física de seguridad R_A · I_Δn ≤ ${entrada.tensionLimiteContactoV} V`
          : `Supera el límite local configurado (${formatearNumeroAr(limiteEfectivoOhm, 1)} Ω)`,
      explicacion:
        entrada.instrumento === 'lazo_zs_notrip'
          ? `Z_s medida (${formatearNumeroAr(valor, 1)} Ω) excede ${formatearNumeroAr(limiteEfectivoOhm, 1)} Ω. Puede deberse a jabalina con alta resistencia, bornera PE floja o alta impedancia de puesta a tierra del transformador (R_B).`
          : `R_A medida (${formatearNumeroAr(valor, 1)} Ω) excede ${formatearNumeroAr(limiteEfectivoOhm, 1)} Ω. Puede deberse a terreno seco/arenoso, jabalina corta/corroída o prensa cable flojo.`,
      siguienteMedicion:
        entrada.instrumento === 'lazo_zs_notrip'
          ? 'Repetir Z_s directamente en la barra de tierra del tablero principal y medir R_A con telurímetro de 3 picas (62 %) para separar la jabalina propia del cableado PE.'
          : 'Inspeccionar el tomacable en la cámara de inspección, repetir con el método del 62 % moviendo la pica de tensión ±10 % para validar meseta, y evaluar jabalina adicional en paralelo.',
    });
  } else {
    zona = 'no_concluyente';
    hipotesis.push({
      titulo: 'Lectura dentro de la banda de incertidumbre operativa IEC 61557',
      explicacion: `El valor (${formatearRangoIntervaloAr(valorIntervaloOhm, 'Ω', 1)}) queda cerca del límite (${formatearNumeroAr(limiteEfectivoOhm, 1)} Ω) o supera el margen conservador (${formatearNumeroAr(limiteConMargenOperativoOhm, 1)} Ω). En suelos secos la resistencia puede subir aún más estacionalmente.`,
      siguienteMedicion:
        entrada.instrumento === 'lazo_zs_notrip'
          ? 'El modo No-Trip (~15 mA) tiene mayor dispersión por ruido de red. Confirmar con telurímetro de 3 picas desconectando el puente de prueba de la jabalina.'
          : 'Repetir la medición desplazando la pica intermedia de tensión (±10 %) para confirmar que estás en zona de potencial cero y evaluar mejora de electrodo.',
    });
  }

  const etiquetaZona = etiquetaZonaInterpretacion(zona);
  const notaLimite =
    limiteLocal !== null
      ? entrada.limiteVerificadoUsuario
        ? `${formatearNumeroAr(limiteLocal, 1)} Ω (confirmado por usuario)`
        : `${formatearNumeroAr(limiteLocal, 1)} Ω (orientativo — a verificar en AEA 90364 / SRT 900/15)`
      : 'Solo condición física U_L / I_Δn';

  const resumen =
    zona === 'compatible'
      ? `${entrada.instrumento === 'lazo_zs_notrip' ? 'Z_s(L–PE)' : 'R_A'} = ${formatearRangoIntervaloAr(valorIntervaloOhm, 'Ω', 1)} — compatible con el límite efectivo (${formatearNumeroAr(limiteEfectivoOhm, 1)} Ω) y U_c ≈ ${formatearRangoIntervaloAr(tensionContactoEstimadaV, 'V', 2)}.`
      : zona === 'no_concluyente'
        ? `${entrada.instrumento === 'lazo_zs_notrip' ? 'Z_s(L–PE)' : 'R_A'} = ${formatearRangoIntervaloAr(valorIntervaloOhm, 'Ω', 1)} — zona de margen operativo IEC 61557 frente a ${formatearNumeroAr(limiteEfectivoOhm, 1)} Ω.`
        : `${entrada.instrumento === 'lazo_zs_notrip' ? 'Z_s(L–PE)' : 'R_A'} = ${formatearRangoIntervaloAr(valorIntervaloOhm, 'Ω', 1)} — supera el límite efectivo (${formatearNumeroAr(limiteEfectivoOhm, 1)} Ω).`;

  const transparencia: EntradaTransparencia = {
    titulo: 'Verificación de Puesta a Tierra en esquema TT (IEC 60364-4-41 / IEC 61557)',
    formula: 'R_A · I_Δn ≤ U_L  →  R_A,máx = U_L / I_Δn;  margen IEC 61557-3 = (2/3) · límite',
    valoresUsados: [
      {
        nombre: 'Instrumento / Lectura',
        valor: `${entrada.instrumento === 'lazo_zs_notrip' ? 'Lazo Z_s No-Trip (cota sup.)' : 'Telurímetro 3 picas'} · ${formatearRangoIntervaloAr(valorIntervaloOhm, 'Ω', 2)}`,
      },
      {
        nombre: 'U_L / I_Δn → R_máx ID',
        valor: `${entrada.tensionLimiteContactoV} V / ${entrada.sensibilidadDiferencialMa} mA = ${formatearNumeroAr(rMaxPorDiferencialOhm, 1)} Ω`,
      },
      { nombre: 'Límite local editable', valor: notaLimite },
      {
        nombre: 'Tensión de contacto U_c',
        valor: formatearRangoIntervaloAr(tensionContactoEstimadaV, 'V', 2),
      },
    ],
    supuestos: [
      'En esquema TT la protección contra contactos indirectos exige disparo del diferencial y continuidad de todas las masas a PE.',
      'El límite local en Ω es editable y debe confirmarse con tu ejemplar vigente de AEA 90364 / Res. SRT 900/15.',
      'Este cálculo no reemplaza el ensayo físico de disparo del interruptor diferencial ni la medición reglamentaria.',
    ],
  };

  return {
    valorIntervaloOhm,
    rMaxPorDiferencialOhm,
    limiteEfectivoOhm,
    tensionContactoEstimadaV,
    limiteConMargenOperativoOhm,
    zona,
    etiquetaZona,
    resumen,
    hipotesis,
    transparencia,
  };
}

/**
 * Contrasta dos mediciones de impedancia de lazo con tensión (`Z_TS` en tablero y `Z_boca` en extremo)
 * para cancelar toda la cadena aguas arriba y aislar el tramo `TS → boca` (IEC 61557-3).
 */
export function evaluarLazoDiferencialZs(
  entrada: EntradaLazoDiferencialZs,
  umbrales: UmbralesDecision,
): ResultadoLazoDiferencialZs {
  const zTs = Math.max(0.01, entrada.zTableroOhm);
  const zBoca = Math.max(0.01, entrada.zBocaOhm);
  const u0 = Math.max(1, entrada.tensionFaseV);

  const deltaZBrutoOhm = zBoca - zTs;
  const inversionDetectada = deltaZBrutoOhm < -0.05;

  // Incertidumbre operativa IEC 61557-3 (mayor en No-Trip ~15 mA que en ensayo alta corriente)
  const fracU = entrada.modoNoTrip ? 0.15 : 0.08;
  const baseU = entrada.modoNoTrip ? 0.08 : 0.03;
  const uTs = Math.max(baseU, zTs * fracU);
  const uBoca = Math.max(baseU, zBoca * fracU);
  const uDiff = Math.hypot(uTs, uBoca);

  const deltaZTramoOhm = crearIntervalo(deltaZBrutoOhm - uDiff, deltaZBrutoOhm + uDiff);

  // Corriente presunta mínima estimada (factor de tensión mínimo c_mín = 0,95 según IEC 60909 / 60364)
  const corrienteFallaPresuntaBocaA = (0.95 * u0) / zBoca;
  const corrienteFallaPresuntaTableroA = (0.95 * u0) / zTs;

  let interpretacion: ResultadoInterpretacion;
  if (inversionDetectada) {
    interpretacion = {
      zona: 'no_concluyente',
      etiquetaZona: etiquetaZonaInterpretacion('no_concluyente'),
      resumen: `Lectura invertida: Z_boca (${formatearNumeroAr(zBoca, 2)} Ω) resulta menor que Z_TS (${formatearNumeroAr(zTs, 2)} Ω).`,
      esperadoConMargen: entrada.esperadoTramoOhm,
      sugerenciaMejora:
        'Repetir 3 veces cada lectura verificando que ambos ensayos usen el mismo par (L–N o L–PE) y la misma fase.',
      hipotesis: [
        {
          titulo: 'Dispersión de modo No-Trip o ruido/armónicos en la red',
          explicacion:
            'Los ensayos de lazo sin disparo usan ~15 mA y pueden oscilar ±0,1–0,3 Ω ante ruido de fuentes conmutadas o ascensores.',
          siguienteMedicion:
            'Tomar 3 lecturas consecutivas en TS y en boca para verificar repetibilidad, o medir continuidad sin tensión (≥ 200 mA) para aislar el tramo.',
        },
        {
          titulo: 'Camino de tierra en paralelo o distinta fase entre TS y boca',
          explicacion:
            'En lazo L–PE, una cañería metálica o estructura puesta a tierra en la boca puede reducir Z_boca respecto al tablero.',
          siguienteMedicion:
            'Verificar si la boca corresponde exactamente a la misma fase medida en el TS y contrastar con L–N.',
        },
      ],
      transparencia: {
        titulo: 'Inversión detectada en contraste diferencial Z_s',
        formula: 'ΔZ_tramo = Z_boca - Z_TS',
        valoresUsados: [
          {
            nombre: 'Z_TS / Z_boca',
            valor: `${formatearNumeroAr(zTs, 2)} Ω / ${formatearNumeroAr(zBoca, 2)} Ω`,
          },
          { nombre: 'ΔZ bruto', valor: `${formatearNumeroAr(deltaZBrutoOhm, 2)} Ω` },
        ],
        supuestos: ['Nunca se recorta un ΔZ negativo a 0 Ω para evitar falsos compatibles.'],
      },
    };
  } else {
    interpretacion = evaluarCompatibilidad(deltaZTramoOhm, entrada.esperadoTramoOhm, umbrales, {
      nombreMagnitud: 'Impedancia diferencial del tramo (Z_boca - Z_TS)',
      unidad: 'Ω',
      esResistencia: true,
    });
  }

  const transparencia: EntradaTransparencia = {
    titulo: 'Contraste diferencial de impedancia de lazo con tensión (IEC 61557-3)',
    formula: 'ΔZ_tramo = Z_boca - Z_TS;  I_k,mín ≈ 0,95 · U₀ / Z',
    valoresUsados: [
      {
        nombre: 'Z_TS (cabecera)',
        valor: `${formatearNumeroAr(zTs, 2)} Ω (I_k,est ≈ ${formatearNumeroAr(corrienteFallaPresuntaTableroA, 0)} A)`,
      },
      {
        nombre: 'Z_boca (extremo)',
        valor: `${formatearNumeroAr(zBoca, 2)} Ω (I_k,est ≈ ${formatearNumeroAr(corrienteFallaPresuntaBocaA, 0)} A)`,
      },
      { nombre: 'ΔZ aislado del tramo', valor: formatearRangoIntervaloAr(deltaZTramoOhm, 'Ω', 2) },
      {
        nombre: 'Esperado del tramo',
        valor: formatearRangoIntervaloAr(entrada.esperadoTramoOhm, 'Ω', 2),
      },
    ],
    supuestos: [
      'La resta Z_boca - Z_TS cancela la impedancia de red, transformador, acometida, LP y montante aguas arriba del tablero.',
      entrada.modoNoTrip
        ? 'Modo No-Trip: incertidumbre ampliada por corriente reducida de ensayo (IEC 61557-3).'
        : 'Ensayo de lazo estándar de alta corriente (IEC 61557-3).',
      'I_k,est es una estimación orientativa en servicio; el poder de corte y disparo magnético deben verificarse con los datos del fabricante y AEA 90364.',
    ],
  };

  return {
    deltaZBrutoOhm,
    deltaZTramoOhm,
    corrienteFallaPresuntaBocaA,
    corrienteFallaPresuntaTableroA,
    inversionDetectada,
    interpretacion,
    transparencia,
  };
}
