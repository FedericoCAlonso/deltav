import { formatearNumeroAr } from '../../core/formato.js';
import {
  etiquetaZonaInterpretacion,
  type EntradaTransparencia,
  type HipotesisMedicion,
  type MaterialConductor,
  type ZonaInterpretacion,
} from '../../core/tipos.js';
import type { TipoAislamiento } from '../caida-tension/norma-iec60364.js';

/**
 * Curva magnética normalizada de interruptor termomagnético (IEC 60898-1).
 * - `B`: disparo instantáneo garantizado a `5 · I_n`.
 * - `C`: disparo instantáneo garantizado a `10 · I_n`.
 * - `D`: disparo instantáneo garantizado a `20 · I_n`.
 */
export type CurvaMagneticaItm = 'B' | 'C' | 'D';

/**
 * Constantes adiabáticas de referencia IEC 60364-4-43 (Tabla 43A) en A·s^0,5 / mm²
 * para tiempos de corte t ≤ 5 s (editables por el usuario).
 */
export const CONSTANTE_ADIABATICA_IEC: Readonly<
  Record<MaterialConductor, Readonly<Record<TipoAislamiento, number>>>
> = Object.freeze({
  cobre: {
    pvc_70: 115,
    xlpe_90: 143,
  },
  aluminio: {
    pvc_70: 76,
    xlpe_90: 94,
  },
});

/**
 * Calibres comerciales habituales de interruptores termomagnéticos (A).
 */
export const CALIBRES_ITM_COMERCIALES_A: readonly number[] = Object.freeze([
  6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125,
]);

/**
 * Entrada para verificar ampacidad corregida `I_z`, coordinación `I_b ≤ I_n ≤ I_z`,
 * disparo magnético (curvas B/C/D) y esfuerzo térmico de cortocircuito adiabático `I²t ≤ k²S²`.
 */
export interface EntradaCoordinacionItm {
  /** Material del conductor (`cobre` o `aluminio`). */
  readonly material: MaterialConductor;
  /** Tipo de aislamiento (`pvc_70` o `xlpe_90`). */
  readonly aislamiento: TipoAislamiento;
  /** Sección individual del conductor `s` (mm²). */
  readonly seccionMm2: number;
  /** Cantidad de conductores en paralelo por fase (`n ≥ 1`). */
  readonly conductoresPorFase: number;
  /** Corriente de proyecto o carga del circuito `I_b` (A). */
  readonly corrienteProyectoIbA: number;
  /**
   * Intensidad admisible de referencia por conductor `I_z0` (A) para el método de instalación
   * (editable; el usuario debe cargarla/confirmarla desde su tabla de AEA 90364).
   */
  readonly ampacidadBaseIz0A: number;
  /** Indica si `I_z0` fue confirmada por el usuario desde AEA 90364. */
  readonly iz0VerificadaUsuario: boolean;
  /** Factor de corrección por temperatura ambiente `k_t` (por defecto 1,0). */
  readonly factorTemperaturaKt: number;
  /** Factor de corrección por agrupamiento de circuitos `k_a` (por defecto 1,0). */
  readonly factorAgrupamientoKa: number;
  /** Factor de corrección por resistividad térmica del terreno `k_s` (solo enterrados D1/D2; defecto 1,0). */
  readonly factorSueloKs?: number;
  /** Etiqueta descriptiva del método constructivo aplicado (ej. «B1 — Unipolares en caño»). */
  readonly metodoInstalacionEtiqueta?: string;
  /** Calibre nominal del interruptor termomagnético `I_n` (A). */
  readonly calibreItmInA: number;
  /** Curva magnética del ITM (`B`, `C` o `D`). */
  readonly curvaItm: CurvaMagneticaItm;
  /** Tensión nominal fase-neutro `U_0` (V, por defecto 220 V). */
  readonly tensionFaseV: number;
  /**
   * Impedancia de lazo medida o estimada al final del circuito `Z_s` (Ω), opcional.
   * Si se provee, verifica disparo magnético en fin de línea (`I_k,mín ≥ I_a`) y esfuerzo adiabático.
   */
  readonly zLazoFinLineaOhm: number | null;
  /** Tiempo estimado de despeje del corto `t` (s, por defecto 0,01 s = 10 ms en disparo magnético). */
  readonly tiempoDespejeCortoS?: number;
}

/**
 * Resultado completo de coordinación térmica, magnética y de cortocircuito.
 */
export interface ResultadoCoordinacionItm {
  /** Intensidad máxima admisible total corregida `I_z = n · I_z0 · k_t · k_a` (A). */
  readonly corrienteAdmisibleIzA: number;
  /** Cumple `I_b ≤ I_n` (no sobrecarga el interruptor). */
  readonly cumpleIbMenorIgualIn: boolean;
  /** Cumple `I_n ≤ I_z` (el interruptor protege al cable contra sobrecarga). */
  readonly cumpleInMenorIgualIz: boolean;
  /** Corriente de disparo magnético peor caso `I_a` (`5/10/20 · I_n`, en A). */
  readonly corrienteDisparoMagneticoIaA: number;
  /** Impedancia de lazo máxima teórica para disparo instantáneo `Z_s,máx = 0,95·U_0 / I_a` (Ω). */
  readonly zLazoMaxTeoricaOhm: number;
  /** Impedancia de lazo máxima operativa IEC 61557-3 (`(2/3) · Z_s,máx`, en Ω). */
  readonly zLazoMaxOperativaOhm: number;
  /** Corriente presunta de corto mínima en fin de línea `I_k,mín = 0,95·U_0 / Z_s` (A), o null. */
  readonly corrienteCortoFinLineaA: number | null;
  /** Indica si dispara en magnético en fin de línea (`I_k,mín ≥ I_a`), o null si no se cargó `Z_s`. */
  readonly cumpleDisparoMagnetico: boolean | null;
  /** Constante adiabática `k` aplicada (IEC 60364-4-43). */
  readonly constanteK: number;
  /** Tiempo máximo adiabático soportado por el cable `t_máx = (k·S / I_k)²` (s), o null. */
  readonly tiempoMaxAdiabaticoS: number | null;
  /** Sección mínima por esfuerzo térmico de cortocircuito `S_mín,cc = I_k·√t / k` (mm²), o null. */
  readonly seccionMinCortoMm2: number | null;
  /** Zona honesta de interpretación en 3 niveles. */
  readonly zona: ZonaInterpretacion;
  /** Etiqueta legible de la zona. */
  readonly etiquetaZona: string;
  /** Resumen directo para tablero e informe. */
  readonly resumen: string;
  /** Hipótesis y verificaciones sugeridas. */
  readonly hipotesis: readonly HipotesisMedicion[];
  /** Transparencia paso a paso. */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Evalúa la coordinación cable–protección (`I_b ≤ I_n ≤ I_z`), el disparo magnético (curvas B/C/D)
 * y la verificación adiabática de cortocircuito (`I²t ≤ k²S²`) según IEC 60364-4-43 / 60898-1 / 60909.
 */
export function evaluarCoordinacionCableItm(
  entrada: EntradaCoordinacionItm,
): ResultadoCoordinacionItm {
  const n = Math.max(1, Math.round(entrada.conductoresPorFase));
  const S = n * Math.max(0.5, entrada.seccionMm2);
  const iz0 = Math.max(0.1, entrada.ampacidadBaseIz0A);
  const kt = Math.max(0.1, entrada.factorTemperaturaKt);
  const ka = Math.max(0.1, entrada.factorAgrupamientoKa);
  const ks = Math.max(0.1, entrada.factorSueloKs ?? 1.0);
  const izTotal = n * iz0 * kt * ka * ks;
  const ib = Math.max(0, entrada.corrienteProyectoIbA);
  const inA = Math.max(1, entrada.calibreItmInA);
  const u0 = Math.max(1, entrada.tensionFaseV);

  const cumpleIbMenorIgualIn = ib <= inA + 1e-6;
  const cumpleInMenorIgualIz = inA <= izTotal + 1e-6;

  const multCurva = entrada.curvaItm === 'B' ? 5 : entrada.curvaItm === 'C' ? 10 : 20;
  const corrienteDisparoMagneticoIaA = multCurva * inA;
  const zLazoMaxTeoricaOhm = (0.95 * u0) / corrienteDisparoMagneticoIaA;
  const zLazoMaxOperativaOhm = zLazoMaxTeoricaOhm * (2 / 3);

  const constanteK = CONSTANTE_ADIABATICA_IEC[entrada.material][entrada.aislamiento];
  const tCorto = Math.max(0.005, entrada.tiempoDespejeCortoS ?? 0.01);

  let corrienteCortoFinLineaA: number | null = null;
  let cumpleDisparoMagnetico: boolean | null = null;
  let tiempoMaxAdiabaticoS: number | null = null;
  let seccionMinCortoMm2: number | null = null;

  if (entrada.zLazoFinLineaOhm !== null && entrada.zLazoFinLineaOhm > 0) {
    corrienteCortoFinLineaA = (0.95 * u0) / entrada.zLazoFinLineaOhm;
    cumpleDisparoMagnetico = corrienteCortoFinLineaA >= corrienteDisparoMagneticoIaA;
    tiempoMaxAdiabaticoS = Math.pow((constanteK * S) / corrienteCortoFinLineaA, 2);
    seccionMinCortoMm2 = (corrienteCortoFinLineaA * Math.sqrt(tCorto)) / constanteK;
  }

  const fallas: HipotesisMedicion[] = [];
  const alertas: HipotesisMedicion[] = [];

  if (!cumpleInMenorIgualIz) {
    fallas.push({
      titulo: `El interruptor (${formatearNumeroAr(inA, 0)} A) supera la ampacidad del cable (I_z = ${formatearNumeroAr(izTotal, 1)} A)`,
      explicacion:
        'Incumple I_n ≤ I_z (IEC 60364-4-43): el cable puede recalentarse en sobrecarga sin que dispare el termomagnético.',
      siguienteMedicion:
        'Bajar el calibre I_n del ITM por debajo de I_z, o aumentar la sección del conductor (o revisar factores de agrupamiento k_a y temperatura k_t).',
    });
  }

  if (!cumpleIbMenorIgualIn) {
    fallas.push({
      titulo: `La carga I_b (${formatearNumeroAr(ib, 1)} A) supera el calibre I_n (${formatearNumeroAr(inA, 0)} A)`,
      explicacion: 'El termomagnético actuará por sobrecarga térmica en servicio normal.',
      siguienteMedicion:
        'Verificar corriente real con pinza amperométrica True-RMS y redimensionar conjunto cable + ITM.',
    });
  }

  if (cumpleDisparoMagnetico === false && corrienteCortoFinLineaA !== null) {
    fallas.push({
      titulo: `Corto en fin de línea (${formatearNumeroAr(corrienteCortoFinLineaA, 0)} A) no garantiza disparo magnético (${formatearNumeroAr(corrienteDisparoMagneticoIaA, 0)} A)`,
      explicacion: `Con curva ${entrada.curvaItm} (${multCurva}·I_n), Z_s medida (${formatearNumeroAr(entrada.zLazoFinLineaOhm ?? 0, 2)} Ω) supera Z_s,máx (${formatearNumeroAr(zLazoMaxTeoricaOhm, 2)} Ω).`,
      siguienteMedicion:
        entrada.curvaItm !== 'B'
          ? 'Evaluar cambio a curva B (5·I_n), aumentar la sección del cable o verificar que Z_s medida no esté inflada por un empalme flojo.'
          : 'Aumentar la sección del conductor para reducir Z_s o incorporar protección diferencial / ajuste magnético inferior.',
    });
  } else if (
    entrada.zLazoFinLineaOhm !== null &&
    entrada.zLazoFinLineaOhm > zLazoMaxOperativaOhm &&
    cumpleDisparoMagnetico === true
  ) {
    alertas.push({
      titulo: `Z_s (${formatearNumeroAr(entrada.zLazoFinLineaOhm, 2)} Ω) supera el margen operativo 2/3 (${formatearNumeroAr(zLazoMaxOperativaOhm, 2)} Ω)`,
      explicacion:
        'Cumple el límite teórico en frío, pero IEC 61557-3 recomienda un margen del 33 % por calentamiento del cable y error del medidor de lazo.',
      siguienteMedicion:
        'Re-verificar Z_s con el circuito en temperatura de servicio o evaluar curva B / sección mayor.',
    });
  }

  if (tiempoMaxAdiabaticoS !== null && tiempoMaxAdiabaticoS < tCorto) {
    fallas.push({
      titulo: `Esfuerzo térmico de cortocircuito excede el límite adiabático (${formatearNumeroAr(tiempoMaxAdiabaticoS * 1000, 1)} ms < ${formatearNumeroAr(tCorto * 1000, 0)} ms)`,
      explicacion: `La energía pasante I²t supera k²·S² (se requeriría al menos ${formatearNumeroAr(seccionMinCortoMm2 ?? 0, 1)} mm²).`,
      siguienteMedicion:
        'Consultar la curva de energía pasante I²t del fabricante del ITM y el poder de corte I_cn en cabecera.',
    });
  }

  if (!entrada.iz0VerificadaUsuario) {
    alertas.push({
      titulo: 'I_z0 pendiente de confirmar en tu tabla de AEA 90364',
      explicacion:
        'La ampacidad base depende del método de instalación (embutido B1/B2, bandeja, enterrado) y tipo de cable (IRAM NM 247-3 / IRAM 2178).',
      siguienteMedicion:
        'Confirmar el valor I_z0 y los factores k_t / k_a en tu ejemplar vigente de AEA 90364-5-52.',
    });
  }

  let zona: ZonaInterpretacion;
  const hipotesis: HipotesisMedicion[] = [];
  if (fallas.length > 0) {
    zona = 'claramente_fuera';
    hipotesis.push(...fallas, ...alertas);
  } else if (alertas.length > 0) {
    zona = 'no_concluyente';
    hipotesis.push(...alertas);
  } else {
    zona = 'compatible';
    hipotesis.push({
      titulo: 'Coordinación térmica y magnética compatible con IEC 60364-4-43',
      explicacion: `I_b (${formatearNumeroAr(ib, 1)} A) ≤ I_n (${formatearNumeroAr(inA, 0)} A) ≤ I_z (${formatearNumeroAr(izTotal, 1)} A), con disparo magnético garantizado hasta Z_s ≤ ${formatearNumeroAr(zLazoMaxOperativaOhm, 2)} Ω (margen 2/3).`,
      siguienteMedicion:
        'Verificar el poder de corte nominal I_cn del ITM frente a la corriente de cortocircuito en cabecera del tablero (especialmente cerca de cámaras transformadoras en CABA).',
    });
  }

  const etiquetaZona = etiquetaZonaInterpretacion(zona);
  const resumen =
    zona === 'compatible'
      ? `I_b ${formatearNumeroAr(ib, 1)} A ≤ I_n ${formatearNumeroAr(inA, 0)} A (${entrada.curvaItm}) ≤ I_z ${formatearNumeroAr(izTotal, 1)} A · Z_s,op ≤ ${formatearNumeroAr(zLazoMaxOperativaOhm, 2)} Ω.`
      : zona === 'no_concluyente'
        ? `I_z = ${formatearNumeroAr(izTotal, 1)} A frente a I_n ${formatearNumeroAr(inA, 0)} A (${entrada.curvaItm}): confirmar I_z0 AEA 90364 o margen operativo Z_s.`
        : `Coordinación fuera de criterio: revisar I_b (${formatearNumeroAr(ib, 1)} A), I_n (${formatearNumeroAr(inA, 0)} A), I_z (${formatearNumeroAr(izTotal, 1)} A) o disparo magnético.`;

  const transparencia: EntradaTransparencia = {
    titulo: 'Coordinación cable–ITM y cortocircuito (IEC 60364-4-43 / 60898-1 / 60909)',
    formula:
      ks !== 1
        ? 'I_z = n·I_z0·k_t·k_a·k_s;  I_b ≤ I_n ≤ I_z;  Z_s,máx = 0,95·U₀/(mult·I_n);  t_máx = (k·S/I_k)²'
        : 'I_z = n·I_z0·k_t·k_a;  I_b ≤ I_n ≤ I_z;  Z_s,máx = 0,95·U₀/(mult·I_n);  t_máx = (k·S/I_k)²',
    valoresUsados: [
      {
        nombre: 'Cable / I_z corregida',
        valor: `${n} × ${formatearNumeroAr(entrada.seccionMm2, 1)} mm² ${entrada.material}${entrada.metodoInstalacionEtiqueta ? ` (${entrada.metodoInstalacionEtiqueta})` : ''} · I_z0=${formatearNumeroAr(iz0, 1)} A · k_t=${formatearNumeroAr(kt, 2)} · k_a=${formatearNumeroAr(ka, 2)}${ks !== 1 ? ` · k_s=${formatearNumeroAr(ks, 2)}` : ''} → I_z=${formatearNumeroAr(izTotal, 1)} A`,
      },
      {
        nombre: 'ITM / Disparo magnético',
        valor: `${formatearNumeroAr(inA, 0)} A curva ${entrada.curvaItm} (I_a = ${formatearNumeroAr(corrienteDisparoMagneticoIaA, 0)} A → Z_s,op ≤ ${formatearNumeroAr(zLazoMaxOperativaOhm, 2)} Ω)`,
      },
      ...(corrienteCortoFinLineaA !== null
        ? [
            {
              nombre: 'Corto en fin de línea / Adiabático',
              valor: `I_k,mín ≈ ${formatearNumeroAr(corrienteCortoFinLineaA, 0)} A · k=${constanteK} → t_máx=${formatearNumeroAr((tiempoMaxAdiabaticoS ?? 0) * 1000, 1)} ms (S_mín,cc=${formatearNumeroAr(seccionMinCortoMm2 ?? 0, 2)} mm²)`,
            },
          ]
        : []),
    ],
    supuestos: [
      'Para ITM domésticos IEC 60898-1, I_2 = 1,45·I_n, por lo que I_n ≤ I_z implica I_2 ≤ 1,45·I_z.',
      'I_z0, k_t y k_a deben contrastarse contra las tablas vigentes de AEA 90364-5-52 según método de instalación.',
      'La sección definitiva debe ser la mayor entre caída de tensión, I_z y cortocircuito.',
    ],
  };

  return {
    corrienteAdmisibleIzA: izTotal,
    cumpleIbMenorIgualIn,
    cumpleInMenorIgualIz,
    corrienteDisparoMagneticoIaA,
    zLazoMaxTeoricaOhm,
    zLazoMaxOperativaOhm,
    corrienteCortoFinLineaA,
    cumpleDisparoMagnetico,
    constanteK,
    tiempoMaxAdiabaticoS,
    seccionMinCortoMm2,
    zona,
    etiquetaZona,
    resumen,
    hipotesis,
    transparencia,
  };
}

/**
 * Entrada para analizar equilibrio trifásico, exceso de corriente en neutro (3º armónico / retorno)
 * y compensación de factor de potencia (kVAr).
 */
export interface EntradaBalanceTrifasico {
  /** Corriente medida en fase L1 (A). */
  readonly iL1A: number;
  /** Corriente medida en fase L2 (A). */
  readonly iL2A: number;
  /** Corriente medida en fase L3 (A). */
  readonly iL3A: number;
  /** Corriente medida en el conductor neutro con pinza True-RMS (A), opcional. */
  readonly iNeutroMedidaA: number | null;
  /** Tensión compuesta entre fases `U_L` (V, por defecto 380 V). */
  readonly tensionLineaV: number;
  /** Factor de potencia actual `cos φ₁` (en `(0,1; 1]`). */
  readonly cosPhiActual: number;
  /** Factor de potencia objetivo `cos φ₂` (por defecto 0,95). */
  readonly cosPhiObjetivo: number;
}

/**
 * Resultado del análisis de balance trifásico, corriente de neutro y compensación reactiva.
 */
export interface ResultadoBalanceTrifasico {
  /** Corriente media por fase (A). */
  readonly corrienteMediaA: number;
  /** Porcentaje máximo de desvío respecto a la media (%). */
  readonly porcentajeDesequilibrio: number;
  /** Corriente teórica de neutro a 50 Hz (suma fasorial a 120°, en A). */
  readonly iNeutroTeorica50HzA: number;
  /** Exceso de corriente en neutro `I_N,med - I_N,teórica` (A), o null si no se midió `I_N`. */
  readonly excesoNeutroA: number | null;
  /** Indica sospecha de 3º armónico o retorno compartido en neutro. */
  readonly alertaArmonicosNeutro: boolean;
  /** Potencia activa total estimada `P` (kW). */
  readonly potenciaActivaKw: number;
  /** Potencia aparente total estimada `S` (kVA). */
  readonly potenciaAparenteKva: number;
  /** Potencia reactiva capacitiva requerida `Q_c` para pasar de `cos φ₁` a `cos φ₂` (kVAr). */
  readonly potenciaCapacitivaKvar: number;
  /** Zona honesta de equilibrio/neutro. */
  readonly zona: ZonaInterpretacion;
  /** Etiqueta legible de la zona. */
  readonly etiquetaZona: string;
  /** Resumen directo. */
  readonly resumen: string;
  /** Hipótesis y recomendaciones prácticas. */
  readonly hipotesis: readonly HipotesisMedicion[];
  /** Fórmulas y valores en transparencia. */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Evalúa el equilibrio de cargas trifásicas, contrasta la corriente de neutro medida contra la
 * suma fasorial a 50 Hz (detectando 3º armónico o retornos) y calcula los kVAr de corrección cos φ.
 */
export function evaluarBalanceTrifasicoYNeutro(
  entrada: EntradaBalanceTrifasico,
): ResultadoBalanceTrifasico {
  const i1 = Math.max(0, entrada.iL1A);
  const i2 = Math.max(0, entrada.iL2A);
  const i3 = Math.max(0, entrada.iL3A);
  const uL = Math.max(1, entrada.tensionLineaV);
  const cos1 = Math.min(1, Math.max(0.1, entrada.cosPhiActual));
  const cos2 = Math.min(1, Math.max(0.1, entrada.cosPhiObjetivo));

  const corrienteMediaA = (i1 + i2 + i3) / 3;
  const maxDesv = Math.max(
    Math.abs(i1 - corrienteMediaA),
    Math.abs(i2 - corrienteMediaA),
    Math.abs(i3 - corrienteMediaA),
  );
  const porcentajeDesequilibrio = corrienteMediaA > 0.05 ? (maxDesv / corrienteMediaA) * 100 : 0;

  // Suma fasorial exacta de tres corrientes desfasadas 120° a 50 Hz:
  const rad = Math.max(0, i1 * i1 + i2 * i2 + i3 * i3 - i1 * i2 - i2 * i3 - i3 * i1);
  const iNeutroTeorica50HzA = Math.sqrt(rad);

  const excesoNeutroA =
    entrada.iNeutroMedidaA !== null ? entrada.iNeutroMedidaA - iNeutroTeorica50HzA : null;
  const umbralExceso = Math.max(1.5, corrienteMediaA * 0.2);
  const alertaArmonicosNeutro = excesoNeutroA !== null && excesoNeutroA > umbralExceso;

  const potenciaAparenteKva = (Math.sqrt(3) * uL * corrienteMediaA) / 1000;
  const potenciaActivaKw = potenciaAparenteKva * cos1;

  const tan1 = Math.tan(Math.acos(cos1));
  const tan2 = Math.tan(Math.acos(cos2));
  const potenciaCapacitivaKvar = cos1 < cos2 ? potenciaActivaKw * (tan1 - tan2) : 0;

  const hipotesis: HipotesisMedicion[] = [];
  let zona: ZonaInterpretacion;

  if (alertaArmonicosNeutro) {
    zona = 'claramente_fuera';
    hipotesis.push({
      titulo: `Corriente de neutro excede en +${formatearNumeroAr(excesoNeutroA ?? 0, 1)} A la suma fasorial a 50 Hz`,
      explicacion:
        'Con cargas lineales a 50 Hz el neutro debería llevar ≈ ' +
        `${formatearNumeroAr(iNeutroTeorica50HzA, 1)} A, pero se miden ${formatearNumeroAr(entrada.iNeutroMedidaA ?? 0, 1)} A. Es compatible con 3º armónico (iluminación LED, PCs, variadores) que se suma en fase en el neutro, o con un retorno compartido de otro tablero.`,
      siguienteMedicion:
        'Verificar temperatura del conductor y bornera de neutro, confirmar sección del neutro (no reducida) y, si instalás capacitores para cos φ, evaluar reactores de desintonía para evitar resonancia armónica.',
    });
  } else if (porcentajeDesequilibrio > 25) {
    zona = 'claramente_fuera';
    hipotesis.push({
      titulo: `Desequilibrio trifásico elevado (${formatearNumeroAr(porcentajeDesequilibrio, 0)} %)`,
      explicacion:
        'Una fase concentrando mucha más carga aumenta la corriente por el neutro, incrementa pérdidas y puede disparar el interruptor principal antes de alcanzar la potencia contratada.',
      siguienteMedicion:
        'Reasignar circuitos monofásicos de mayor consumo desde la fase más cargada hacia la más liviana en el tablero seccional.',
    });
  } else if (porcentajeDesequilibrio > 15) {
    zona = 'no_concluyente';
    hipotesis.push({
      titulo: `Desequilibrio moderado (${formatearNumeroAr(porcentajeDesequilibrio, 0)} %)`,
      explicacion:
        'Aceptable en operación puntual, pero conviene vigilarlo en horas pico para evitar disparos del general.',
      siguienteMedicion:
        'Repetir lectura con pinza True-RMS en horario de máxima demanda (aire acondicionado / bombas).',
    });
  } else {
    zona = 'compatible';
    hipotesis.push({
      titulo: 'Distribución de cargas compatible con operación equilibrada',
      explicacion: `Desvío máximo ${formatearNumeroAr(porcentajeDesequilibrio, 0)} % y neutro teórico ≈ ${formatearNumeroAr(iNeutroTeorica50HzA, 1)} A.`,
      siguienteMedicion:
        entrada.iNeutroMedidaA === null
          ? 'Medir también I_N con pinza True-RMS para descartar sobrecarga oculta por 3º armónico.'
          : 'Si cos φ está por debajo del exigido por la distribuidora, verificar los kVAr calculados con un analizador de redes.',
    });
  }

  const etiquetaZona = etiquetaZonaInterpretacion(zona);
  const resumen =
    `Media ${formatearNumeroAr(corrienteMediaA, 1)} A · Deseq. ${formatearNumeroAr(porcentajeDesequilibrio, 0)} % · ` +
    `P ≈ ${formatearNumeroAr(potenciaActivaKw, 2)} kW` +
    (potenciaCapacitivaKvar > 0.05
      ? ` · Q_c ≈ ${formatearNumeroAr(potenciaCapacitivaKvar, 2)} kVAr`
      : '');

  const transparencia: EntradaTransparencia = {
    titulo: 'Balance trifásico, corriente de neutro y compensación cos φ',
    formula: 'I_N,50Hz = √(I₁² + I₂² + I₃² - I₁I₂ - I₂I₃ - I₃I₁);  Q_c = P · (tan φ₁ - tan φ₂)',
    valoresUsados: [
      {
        nombre: 'Fases L1 / L2 / L3',
        valor: `${formatearNumeroAr(i1, 1)} / ${formatearNumeroAr(i2, 1)} / ${formatearNumeroAr(i3, 1)} A (media ${formatearNumeroAr(corrienteMediaA, 1)} A)`,
      },
      {
        nombre: 'I_N teórica / medida',
        valor: `${formatearNumeroAr(iNeutroTeorica50HzA, 1)} A / ${entrada.iNeutroMedidaA !== null ? `${formatearNumeroAr(entrada.iNeutroMedidaA, 1)} A` : 'no cargada'}`,
      },
      {
        nombre: 'Potencia / Compensación',
        valor: `P = ${formatearNumeroAr(potenciaActivaKw, 2)} kW · S = ${formatearNumeroAr(potenciaAparenteKva, 2)} kVA · Q_c (${formatearNumeroAr(cos1, 2)} → ${formatearNumeroAr(cos2, 2)}) = ${formatearNumeroAr(potenciaCapacitivaKvar, 2)} kVAr`,
      },
    ],
    supuestos: [
      'La fórmula de I_N teórica asume corrientes senoidales puras a 50 Hz con igual factor de potencia en las 3 fases.',
      'Confirmar el cos φ mínimo exigido en el cuadro tarifario de tu distribuidora (Edenor / Edesur) antes de dimensionar un banco de capacitores.',
    ],
  };

  return {
    corrienteMediaA,
    porcentajeDesequilibrio,
    iNeutroTeorica50HzA,
    excesoNeutroA,
    alertaArmonicosNeutro,
    potenciaActivaKw,
    potenciaAparenteKva,
    potenciaCapacitivaKvar,
    zona,
    etiquetaZona,
    resumen,
    hipotesis,
    transparencia,
  };
}

/**
 * Entrada para evaluar un hallazgo termográfico en bornes, térmicas o cables de un tablero.
 */
export interface EntradaTermografia {
  /** Temperatura medida en el punto caliente (°C). */
  readonly tempCalienteC: number;
  /** Temperatura de referencia en otra fase sana o componente similar bajo carga parecida (°C). */
  readonly tempReferenciaSanaC: number;
  /** Temperatura ambiente dentro o junto al tablero (°C). */
  readonly tempAmbienteC: number;
  /** Corriente medida en el conductor del punto caliente (A). */
  readonly corrienteMedidaA: number;
  /** Corriente admisible / calibre de referencia del circuito `I_z` o `I_n` (A). */
  readonly corrienteReferenciaA: number;
}

/**
 * Resultado del diagnóstico termográfico discriminando borne flojo vs sobrecarga.
 */
export interface ResultadoTermografia {
  /** Salto térmico respecto a fase/componente similar `ΔT_fases` (°C). */
  readonly deltaTFasesC: number;
  /** Elevación sobre temperatura ambiente `ΔT_amb` (°C). */
  readonly deltaTAmbienteC: number;
  /** Relación de carga `I / I_ref` (%). */
  readonly porcentajeCarga: number;
  /** Causa física más probable orientada por `ΔT_fases` vs `% carga`. */
  readonly diagnosticoProbable: 'normal' | 'borne_flojo' | 'sobrecarga' | 'mixto';
  /** Zona honesta de prioridad (referencia orientativa NFPA 70B). */
  readonly zona: ZonaInterpretacion;
  /** Etiqueta legible de la zona. */
  readonly etiquetaZona: string;
  /** Resumen directo. */
  readonly resumen: string;
  /** Hipótesis y acción recomendada. */
  readonly hipotesis: readonly HipotesisMedicion[];
  /** Fórmulas y supuestos (incluyendo advertencia de emisividad en cobre desnudo). */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Evalúa una lectura termográfica en tablero (referencia orientativa NFPA 70B),
 * discriminando falso contacto/bornera floja de una sobrecarga del circuito.
 */
export function evaluarTermografiaBornera(entrada: EntradaTermografia): ResultadoTermografia {
  const deltaTFasesC = entrada.tempCalienteC - entrada.tempReferenciaSanaC;
  const deltaTAmbienteC = entrada.tempCalienteC - entrada.tempAmbienteC;
  const porcentajeCarga =
    entrada.corrienteReferenciaA > 0
      ? (entrada.corrienteMedidaA / entrada.corrienteReferenciaA) * 100
      : 0;

  let diagnosticoProbable: ResultadoTermografia['diagnosticoProbable'];
  if (deltaTFasesC < 4 && entrada.tempCalienteC < 50 && porcentajeCarga <= 90) {
    diagnosticoProbable = 'normal';
  } else if (deltaTFasesC >= 4 && porcentajeCarga < 85) {
    diagnosticoProbable = 'borne_flojo';
  } else if (deltaTFasesC < 4 && porcentajeCarga >= 90) {
    diagnosticoProbable = 'sobrecarga';
  } else {
    diagnosticoProbable = 'mixto';
  }

  let zona: ZonaInterpretacion;
  const hipotesis: HipotesisMedicion[] = [];

  if (deltaTFasesC > 15 || deltaTAmbienteC > 40 || entrada.tempCalienteC >= 70) {
    zona = 'claramente_fuera';
    hipotesis.push({
      titulo:
        diagnosticoProbable === 'borne_flojo'
          ? `Punto caliente localizado (ΔT = +${formatearNumeroAr(deltaTFasesC, 0)} °C) compatible con borne flojo o sulfatado`
          : diagnosticoProbable === 'sobrecarga'
            ? `Sobrecalentamiento generalizado (${formatearNumeroAr(entrada.tempCalienteC, 0)} °C) compatible con sobrecarga (${formatearNumeroAr(porcentajeCarga, 0)} %)`
            : `Temperatura crítica (${formatearNumeroAr(entrada.tempCalienteC, 0)} °C · ΔT = +${formatearNumeroAr(deltaTFasesC, 0)} °C): intervención prioritaria`,
      explicacion:
        'Supera los umbrales de referencia orientativos (NFPA 70B: ΔT > 15 °C entre componentes similares o T ≥ 70 °C en PVC). Riesgo de degradación de aislación y carbonización.',
      siguienteMedicion:
        'Desenergizar, verificar torque del borne, estado del cobre/terminal y resistencia de contacto (o caída de tensión en mV entre entrada y salida del borne bajo carga).',
    });
  } else if (deltaTFasesC >= 4 || deltaTAmbienteC >= 20 || entrada.tempCalienteC >= 55) {
    zona = 'no_concluyente';
    hipotesis.push({
      titulo: `Elevación térmica moderada (ΔT_fases = +${formatearNumeroAr(deltaTFasesC, 0)} °C, T = ${formatearNumeroAr(entrada.tempCalienteC, 0)} °C)`,
      explicacion:
        diagnosticoProbable === 'borne_flojo'
          ? 'Diferencia localizada con carga por debajo del 85 %: posible inicio de aflojamiento o calentamiento del contacto.'
          : 'Conviene verificar si la carga de esa fase es mayor que la de referencia antes de concluir falso contacto.',
      siguienteMedicion:
        'Medir con pinza ambas fases simultáneamente, apuntar sobre la aislación/cinta negra (no sobre cobre brillante) y programar reapriete preventivo.',
    });
  } else {
    zona = 'compatible';
    hipotesis.push({
      titulo: 'Perfil térmico compatible con operación normal',
      explicacion: `ΔT entre fases de ${formatearNumeroAr(deltaTFasesC, 0)} °C y temperatura máxima de ${formatearNumeroAr(entrada.tempCalienteC, 0)} °C sin anomalía localizada.`,
      siguienteMedicion:
        'Si el relevamiento se hizo con baja carga (< 40 %), repetir en horario de demanda normal (el calentamiento por efecto Joule crece con I²).',
    });
  }

  const etiquetaZona = etiquetaZonaInterpretacion(zona);
  const resumen = `T = ${formatearNumeroAr(entrada.tempCalienteC, 0)} °C (ΔT_fases ${formatearNumeroAr(deltaTFasesC, 0)} °C · ΔT_amb ${formatearNumeroAr(deltaTAmbienteC, 0)} °C · carga ${formatearNumeroAr(porcentajeCarga, 0)} %).`;

  const transparencia: EntradaTransparencia = {
    titulo: 'Diagnóstico termográfico de bornera / tablero (Ref. NFPA 70B)',
    formula: 'ΔT_fases = T_caliente - T_sana;  ΔT_amb = T_caliente - T_amb;  Carga% = 100·I/I_ref',
    valoresUsados: [
      {
        nombre: 'Temperaturas (caliente / sana / amb.)',
        valor: `${formatearNumeroAr(entrada.tempCalienteC, 0)} / ${formatearNumeroAr(entrada.tempReferenciaSanaC, 0)} / ${formatearNumeroAr(entrada.tempAmbienteC, 0)} °C`,
      },
      {
        nombre: 'ΔT_fases / ΔT_amb',
        valor: `${formatearNumeroAr(deltaTFasesC, 1)} °C / ${formatearNumeroAr(deltaTAmbienteC, 1)} °C`,
      },
      {
        nombre: 'Carga medida / referencia',
        valor: `${formatearNumeroAr(entrada.corrienteMedidaA, 1)} A / ${formatearNumeroAr(entrada.corrienteReferenciaA, 1)} A (${formatearNumeroAr(porcentajeCarga, 0)} %)`,
      },
    ],
    supuestos: [
      'CUIDADO EMISIVIDAD: el cobre o metal desnudo brillante refleja la temperatura ambiente y lee mucho menos que lo real. Medir siempre sobre la aislación de PVC, cuerpo de la térmica o cinta aisladora negra mate (ε ≈ 0,95).',
      'Los umbrales ΔT (4 °C / 15 °C) son referencias prácticas orientativas tipo NFPA 70B y dependen de la carga al momento de la inspección (calentamiento proporcional a I²).',
    ],
  };

  return {
    deltaTFasesC,
    deltaTAmbienteC,
    porcentajeCarga,
    diagnosticoProbable,
    zona,
    etiquetaZona,
    resumen,
    hipotesis,
    transparencia,
  };
}
