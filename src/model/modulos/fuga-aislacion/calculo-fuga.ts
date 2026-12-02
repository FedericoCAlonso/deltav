import { formatearNumeroAr, formatearRangoIntervaloAr } from '../../core/formato.js';
import { crearIntervalo, type Intervalo } from '../../core/intervalo.js';
import {
  etiquetaZonaInterpretacion,
  type EntradaTransparencia,
  type HipotesisMedicion,
  type ZonaInterpretacion,
} from '../../core/tipos.js';

/**
 * Sensibilidades nominales habituales de interruptores diferenciales (en mA).
 */
export type SensibilidadDiferencialMa = 10 | 30 | 100 | 300 | 500;

/**
 * Tensión continua nominal de ensayo en megóhmetros de instalación (en V).
 */
export type TensionEnsayoMegohmetroV = 250 | 500 | 1000;

/**
 * Datos de entrada para evaluar corriente diferencial / fuga medida con pinza en servicio.
 */
export interface EntradaFugaPinza {
  /** Sensibilidad nominal IΔn del interruptor diferencial (por ejemplo 30 mA). */
  readonly sensibilidadMa: SensibilidadDiferencialMa;
  /** Modo de toma: abrazando conductores activos juntos (`directa`) o restando fase y neutro (`resta`). */
  readonly modoPinza: 'directa' | 'resta';
  /** Lectura directa en mA abrazando fase y neutro juntos. */
  readonly fugaDirectaMa: number;
  /** Corriente medida en fase (A), usada si `modoPinza === 'resta'`. */
  readonly corrienteFaseA?: number;
  /** Corriente medida en neutro (A), usada si `modoPinza === 'resta'`. */
  readonly corrienteNeutroA?: number;
  /** Incertidumbre estimada de la pinza en mA (en modo resta es mucho mayor que con pinza de fuga). */
  readonly incertidumbreMa?: number;
}

/**
 * Resultado del análisis de corriente de fuga en vivo frente a la ventana del diferencial.
 */
export interface ResultadoFugaPinza {
  /** Intervalo estimado de corriente diferencial en mA. */
  readonly fugaIntervaloMa: Intervalo;
  /** Porcentaje central respecto a IΔn (%). */
  readonly porcentajeDeSensibilidad: number;
  /** Ventana típica de disparo de un diferencial estándar: [0,5·IΔn; 1,0·IΔn] en mA. */
  readonly rampaDisparoMa: Intervalo;
  /** Clasificación honesta en 3 zonas. */
  readonly zona: ZonaInterpretacion;
  /** Rótulo legible de la zona. */
  readonly etiquetaZona: string;
  /** Explicación directa en español llano. */
  readonly resumen: string;
  /** Hipótesis y siguiente medición concreta. */
  readonly hipotesis: readonly HipotesisMedicion[];
  /** Fórmulas y supuestos visibles bajo demanda. */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Lectura individual de resistencia de aislación en MΩ (admite fondo de escala `> límite / OL`).
 */
export interface LecturaAislacionPar {
  /** Valor numérico leído en MΩ. */
  readonly valorMohm: number;
  /** Indica si el megóhmetro marcó «mayor que fondo de escala» (OL / > máx). */
  readonly mayorQueEscala: boolean;
}

/**
 * Entrada para contrastar mediciones de aislación con megóhmetro (circuito desenergizado).
 */
export interface EntradaAislacionMegohmetro {
  /** Tensión continua de ensayo seleccionada en el instrumento (250, 500 o 1000 V). */
  readonly tensionEnsayoV: TensionEnsayoMegohmetroV;
  /** Lectura entre Línea y Tierra (PE), o null si aún no se midió. */
  readonly lineaTierra: LecturaAislacionPar | null;
  /** Lectura entre Neutro y Tierra (PE), o null si aún no se midió. */
  readonly neutroTierra: LecturaAislacionPar | null;
  /** Lectura entre Línea y Neutro, o null si aún no se midió. */
  readonly lineaNeutro: LecturaAislacionPar | null;
  /**
   * Umbral mínimo de referencia editable por el usuario (en MΩ).
   * Se etiqueta explícitamente como «a verificar en AEA 90364» hasta confirmación del usuario.
   */
  readonly referenciaMinimaMohm: number;
  /** Estado de verificación del umbral por parte del usuario. */
  readonly referenciaVerificadaUsuario: boolean;
}

/**
 * Resultado del contraste de aislación con megóhmetro.
 */
export interface ResultadoAislacionMegohmetro {
  /** Peor par detectado (nombre y valor en MΩ), o null si no se cargó ninguna lectura. */
  readonly peorPar: { readonly nombre: string; readonly lectura: LecturaAislacionPar } | null;
  /** Zona honesta de interpretación (null si aún no hay lecturas). */
  readonly zona: ZonaInterpretacion | null;
  /** Etiqueta de la zona. */
  readonly etiquetaZona: string;
  /** Resumen claro en español indicando qué par revisar. */
  readonly resumen: string;
  /** Hipótesis técnicas con la siguiente medición para acorralar la pérdida. */
  readonly hipotesis: readonly HipotesisMedicion[];
  /** Detalle transparente de valores y supuestos. */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Evalúa una lectura de corriente diferencial con pinza frente a la sensibilidad IΔn del diferencial.
 * @param entrada Datos medidos con pinza.
 * @returns Diagnóstico honesto frente a la rampa de disparo [0,5·IΔn; 1,0·IΔn].
 */
export function evaluarFugaPinza(entrada: EntradaFugaPinza): ResultadoFugaPinza {
  const iDelta = entrada.sensibilidadMa;
  const valorCentralMa =
    entrada.modoPinza === 'resta'
      ? Math.abs((entrada.corrienteFaseA ?? 0) - (entrada.corrienteNeutroA ?? 0)) * 1000
      : Math.max(0, entrada.fugaDirectaMa);

  // En modo resta de dos lecturas en amperios la incertidumbre es alta (~30 mA); abrazando juntos es baja (~0,5 mA)
  const uMa =
    entrada.incertidumbreMa ??
    (entrada.modoPinza === 'resta'
      ? Math.max(15, valorCentralMa * 0.15)
      : Math.max(0.5, valorCentralMa * 0.03));

  const fugaIntervaloMa = crearIntervalo(Math.max(0, valorCentralMa - uMa), valorCentralMa + uMa);
  const rampaDisparoMa = crearIntervalo(0.5 * iDelta, iDelta);
  const umbralHolgadoMa = 0.3 * iDelta;
  const porcentajeDeSensibilidad = (valorCentralMa / iDelta) * 100;

  let zona: ZonaInterpretacion;
  const hipotesis: HipotesisMedicion[] = [];

  if (fugaIntervaloMa.max <= umbralHolgadoMa) {
    zona = 'compatible';
    hipotesis.push({
      titulo: 'Corriente diferencial baja respecto a la sensibilidad del diferencial',
      explicacion: `El valor medido (${formatearRangoIntervaloAr(fugaIntervaloMa, 'mA', 1)}) queda por debajo del 30 % de IΔn (${formatearNumeroAr(umbralHolgadoMa, 1)} mA).`,
      siguienteMedicion:
        'Si el diferencial dispara de forma intermitente (lluvia, arranque de motor o termotanque), medir en el momento en que entra ese consumo o ensayar aislación con megóhmetro sin tensión.',
    });
  } else if (fugaIntervaloMa.min >= 0.5 * iDelta) {
    zona = 'claramente_fuera';
    hipotesis.push(
      {
        titulo: 'Fuga permanente dentro de la zona de disparo del diferencial',
        explicacion: `Un diferencial de ${iDelta} mA puede disparar legítimamente a partir de ${formatearNumeroAr(0.5 * iDelta, 1)} mA (50 % de IΔn).`,
        siguienteMedicion:
          'Manteniendo la pinza abrazando L+N en cabecera, bajar las térmicas seccionales una por una para identificar en qué circuito cae la lectura.',
      },
      {
        titulo: 'Pérdida de aislación en artefacto conectado o en el cableado',
        explicacion:
          'Una vez identificado el circuito, la fuga puede venir de un equipo enchufado (resistencia calefactora, fuente) o de humedad en cajas.',
        siguienteMedicion:
          'Desenchufar todas las cargas de ese circuito, cortar tensión y medir aislación L-PE y N-PE con megóhmetro a 500 V.',
      },
    );
  } else {
    zona = 'no_concluyente';
    hipotesis.push({
      titulo:
        entrada.modoPinza === 'resta'
          ? 'Incertidumbre alta al restar I_L e I_N por separado'
          : 'Fuga intermedia cercana al umbral del 50 % de IΔn',
      explicacion:
        entrada.modoPinza === 'resta'
          ? 'Restar dos lecturas en amperios tiene mucho margen de error frente a miliamperios.'
          : 'Una fuga entre 30 % y 50 % de IΔn deja poco margen: cualquier transitorio o filtro EMC adicional puede hacer saltar el diferencial.',
      siguienteMedicion:
        entrada.modoPinza === 'resta'
          ? 'Abrazar Fase y Neutro JUNTOS dentro de la misma mordaza de una pinza miliamperimétrica de fugas.'
          : 'Medir cada circuito derivado abrazando su par L+N por separado para ver si la fuga está repartida en muchos filtros o concentrada en uno solo.',
    });
  }

  const etiquetaZona = etiquetaZonaInterpretacion(zona);
  const resumen =
    zona === 'compatible'
      ? `Fuga medida ${formatearRangoIntervaloAr(fugaIntervaloMa, 'mA', 1)} (${formatearNumeroAr(porcentajeDeSensibilidad, 0)} % de ${iDelta} mA): margen holgado debajo de la rampa de disparo (${formatearRangoIntervaloAr(rampaDisparoMa, 'mA', 0)}).`
      : zona === 'no_concluyente'
        ? `Fuga medida ${formatearRangoIntervaloAr(fugaIntervaloMa, 'mA', 1)} (${formatearNumeroAr(porcentajeDeSensibilidad, 0)} % de ${iDelta} mA): zona intermedia o con incertidumbre alta.`
        : `Fuga medida ${formatearRangoIntervaloAr(fugaIntervaloMa, 'mA', 1)} (${formatearNumeroAr(porcentajeDeSensibilidad, 0)} % de ${iDelta} mA): alcanza la rampa de disparo del diferencial (${formatearRangoIntervaloAr(rampaDisparoMa, 'mA', 0)}).`;

  const transparencia: EntradaTransparencia = {
    titulo: 'Evaluación de corriente diferencial en servicio',
    formula: 'Rampa típica de disparo: [0,5 · IΔn; 1,0 · IΔn];  Margen holgado: < 0,3 · IΔn',
    valoresUsados: [
      { nombre: 'Sensibilidad IΔn', valor: `${iDelta} mA` },
      { nombre: 'Fuga estimada', valor: formatearRangoIntervaloAr(fugaIntervaloMa, 'mA', 1) },
      { nombre: 'Rampa de disparo', valor: formatearRangoIntervaloAr(rampaDisparoMa, 'mA', 1) },
    ],
    supuestos: [
      'Una corriente diferencial baja en un instante no garantiza aislación sana si hay humedad o artefactos desconectados en ese momento.',
    ],
  };

  return {
    fugaIntervaloMa,
    porcentajeDeSensibilidad,
    rampaDisparoMa,
    zona,
    etiquetaZona,
    resumen,
    hipotesis,
    transparencia,
  };
}

/**
 * Fondos de escala habituales en megóhmetros digitales de instalación (en MΩ).
 */
export type FondoEscalaMegohmetroMohm = 200 | 500 | 1000 | 2000;

/**
 * Tipo temporal de interruptor diferencial según IEC 61008-1 / IEC 61009-1.
 * - `general`: disparo instantáneo estándar (tipo G).
 * - `selectivo_s`: disparo retardado selectivo (tipo S, aguas arriba de diferenciales instantáneos).
 */
export type TipoTemporalDiferencial = 'general' | 'selectivo_s';

/**
 * Clase de forma de onda de corriente residual del interruptor diferencial (IEC 61008-1 / 62423):
 * - `AC`: solo corriente alterna senoidal.
 * - `A`: CA senoidal y corriente continua pulsante (electrónica doméstica, lavarropas, inducción).
 * - `F`: como A + frecuencias mixtas (variadores monofásicos, aires inverter).
 * - `B`: como F + corriente continua lisa (cargadores VE, fotovoltaica, variadores trifásicos).
 */
export type ClaseDiferencial = 'AC' | 'A' | 'F' | 'B';

/**
 * Forma de onda aplicada por el probador de diferenciales en el ensayo:
 * - `ca_senoidal`: corriente alterna senoidal (`0,5·I_Δn` no-disparo; rampa `[0,5; 1,0]·I_Δn`).
 * - `cc_pulsante`: corriente continua pulsante (para clases A/F/B: no-disparo `0,35·I_Δn`; rampa `[0,35; 1,4]·I_Δn` o hasta `2,0·I_Δn` en 10 mA).
 */
export type FormaOndaEnsayoRcd = 'ca_senoidal' | 'cc_pulsante';

/**
 * Resultado del ensayo de no-disparo a `0,5 · I_Δn` (o `0,35 · I_Δn` en CC pulsante).
 */
export type ResultadoMedioIn = 'no_ensayado' | 'no_disparo' | 'disparo';

/**
 * Resultado de la prueba mecánica del botón `Test` del interruptor diferencial.
 */
export type ResultadoBotonTest = 'no_ensayado' | 'abre_ok' | 'no_abre';

/**
 * Estado individual PASA / LÍMITE / NO PASA de cada prueba cargada del diferencial.
 */
export type EstadoVerificacionRcd = 'pasa' | 'limite' | 'no_pasa';

/**
 * Fila individual del checklist de evaluación prueba por prueba del diferencial.
 */
export interface VerificacionEnsayoRcd {
  /** Nombre corto del ensayo (ej. «Botón Test», «1 × I_Δn (0° / 180°)»). */
  readonly prueba: string;
  /** Lectura cargada formateada. */
  readonly medido: string;
  /** Criterio normativo IEC 61008-1 / 61557-6 aplicado. */
  readonly criterio: string;
  /** Resultado individual de esta prueba. */
  readonly estado: EstadoVerificacionRcd;
}

/**
 * Datos de entrada para evaluar un ensayo completo de interruptor diferencial (ID) en servicio.
 */
export interface EntradaPruebaDiferencial {
  /** Sensibilidad nominal I_Δn del diferencial (mA). */
  readonly sensibilidadMa: SensibilidadDiferencialMa;
  /** Tipo temporal: general instantáneo o selectivo tipo S. */
  readonly tipoTemporal: TipoTemporalDiferencial;
  /** Clase de forma de onda del diferencial (`AC`, `A`, `F`, `B`; defecto `'AC'`). */
  readonly claseDiferencial?: ClaseDiferencial;
  /** Forma de onda inyectada por el probador (defecto `'ca_senoidal'`). */
  readonly formaOndaEnsayo?: FormaOndaEnsayoRcd;
  /** Prueba mecánica del botón Test en el frente del ID (defecto `'no_ensayado'`). */
  readonly botonTest?: ResultadoBotonTest;
  /** Tensión de contacto medida `U_f` durante el ensayo (V), o null si no se cargó. */
  readonly tensionContactoUfV?: number | null;
  /** Tensión límite de contacto convencional `U_L` (24 V húmedo/obra o 50 V seco; defecto 24 V). */
  readonly tensionLimiteContactoV?: 24 | 50;
  /** Ensayo de no-disparo a `0,5 · I_Δn` (o `0,35 · I_Δn` en pulsante). */
  readonly pruebaMedioIn: ResultadoMedioIn;
  /** Tiempo de disparo medido a `1 × I_Δn` con ángulo de fase `0°` (ms), o null si no se cargó. */
  readonly tiempo1x0Ms: number | null;
  /** Tiempo de disparo medido a `1 × I_Δn` con ángulo de fase `180°` (ms), o null si no se cargó. */
  readonly tiempo1x180Ms: number | null;
  /** Tiempo de disparo medido a `2 × I_Δn` (ms), o null si no se cargó. */
  readonly tiempo2xMs?: number | null;
  /** Tiempo de disparo medido a `5 × I_Δn` a `0°` (ms), o null si no se cargó. */
  readonly tiempo5xMs: number | null;
  /** Tiempo de disparo medido a `5 × I_Δn` a `180°` (ms), o null si no se cargó. */
  readonly tiempo5x180Ms?: number | null;
  /** Corriente de disparo medida en ensayo de rampa (mA), o null si no se cargó. */
  readonly corrienteRampaMa: number | null;
  /** Indica si el usuario confirmó los tiempos/criterios frente a AEA 90364 / Res. SRT 900/15. */
  readonly limitesVerificadosUsuario: boolean;
}

/**
 * Resultado del diagnóstico del ensayo de interruptor diferencial (IEC 61008-1 / IEC 61557-6).
 */
export interface ResultadoPruebaDiferencial {
  /** Peor tiempo medido a `1 × I_Δn` entre 0° y 180° (ms), o null si no se cargó ninguno. */
  readonly peorTiempo1xMs: number | null;
  /** Peor tiempo medido a `5 × I_Δn` entre 0° y 180° (ms), o null si no se cargó ninguno. */
  readonly peorTiempo5xMs: number | null;
  /** Tiempo máximo de referencia IEC 61008 a `1 × I_Δn` (300 ms general / 500 ms tipo S). */
  readonly limiteMax1xMs: number;
  /** Tiempo mínimo de no-actuación en selectivos tipo S a `1 × I_Δn` (0 ms general / 130 ms tipo S). */
  readonly limiteMin1xMs: number;
  /** Tiempo máximo de referencia IEC 61008 a `2 × I_Δn` (150 ms general / 200 ms tipo S). */
  readonly limiteMax2xMs: number;
  /** Tiempo mínimo de no-actuación en selectivos tipo S a `2 × I_Δn` (0 ms general / 60 ms tipo S). */
  readonly limiteMin2xMs: number;
  /** Tiempo máximo de referencia IEC 61008 a `5 × I_Δn` (40 ms general / 150 ms tipo S). */
  readonly limiteMax5xMs: number;
  /** Tiempo mínimo de no-actuación en selectivos tipo S a `5 × I_Δn` (0 ms general / 50 ms tipo S). */
  readonly limiteMin5xMs: number;
  /** Ventana reglamentaria de rampa IEC 61008 según clase y forma de onda (mA). */
  readonly ventanaRampaMa: Intervalo;
  /** Factor de no-disparo aplicable (`0,5` en CA senoidal, `0,35` en CC pulsante). */
  readonly factorNoDisparo: number;
  /** Checklist individual PASA / LÍMITE / NO PASA por cada prueba cargada. */
  readonly verificaciones: readonly VerificacionEnsayoRcd[];
  /** Veredicto global directo de obra: PASA, PARCIAL/LÍMITE, NO PASA o pendiente. */
  readonly veredictoGlobal: 'pasa' | 'parcial' | 'no_pasa' | 'pendiente';
  /** Etiqueta clara del veredicto global («PASA», «PARCIAL / EN LÍMITE», «NO PASA»). */
  readonly etiquetaVeredicto: string;
  /** Clasificación honesta en 3 zonas (null si aún no se cargó ningún dato de ensayo). */
  readonly zona: ZonaInterpretacion | null;
  /** Etiqueta legible de la zona. */
  readonly etiquetaZona: string;
  /** Resumen claro para obra e informe. */
  readonly resumen: string;
  /** Hipótesis discriminantes (diferencial fatigado vs fuga de fondo previa). */
  readonly hipotesis: readonly HipotesisMedicion[];
  /** Fórmulas y criterios visibles en el panel «Cuentas». */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Evalúa las lecturas del probador de diferenciales (`Test`, `U_f`, `0,5×`, `1× 0°/180°`, `2×`,
 * `5× 0°/180°` y rampa en mA) según IEC 61008-1 / IEC 61557-6, emitiendo un veredicto
 * prueba por prueba (PASA / LÍMITE / NO PASA) y distinguiendo fallas del ID de fugas previas.
 */
export function evaluarPruebaDiferencial(
  entrada: EntradaPruebaDiferencial,
): ResultadoPruebaDiferencial {
  const esSelectivo = entrada.tipoTemporal === 'selectivo_s';
  const clase: ClaseDiferencial = entrada.claseDiferencial ?? 'AC';
  const formaOnda: FormaOndaEnsayoRcd =
    clase === 'AC' ? 'ca_senoidal' : (entrada.formaOndaEnsayo ?? 'ca_senoidal');
  const botonTest: ResultadoBotonTest = entrada.botonTest ?? 'no_ensayado';
  const tensionUfV = entrada.tensionContactoUfV ?? null;
  const tensionLimiteV = entrada.tensionLimiteContactoV ?? 24;
  const tiempo2xMs = entrada.tiempo2xMs ?? null;
  const tiempo5x180Ms = entrada.tiempo5x180Ms ?? null;

  const limiteMax1xMs = esSelectivo ? 500 : 300;
  const limiteMin1xMs = esSelectivo ? 130 : 0;
  const limiteMax2xMs = esSelectivo ? 200 : 150;
  const limiteMin2xMs = esSelectivo ? 60 : 0;
  const limiteMax5xMs = esSelectivo ? 150 : 40;
  const limiteMin5xMs = esSelectivo ? 50 : 0;

  const esPulsante = formaOnda === 'cc_pulsante';
  const factorNoDisparo = esPulsante ? 0.35 : 0.5;
  const factorRampaMax = esPulsante ? (entrada.sensibilidadMa <= 10 ? 2.0 : 1.4) : 1.0;
  const ventanaRampaMa = crearIntervalo(
    factorNoDisparo * entrada.sensibilidadMa,
    factorRampaMax * entrada.sensibilidadMa,
  );

  const tiempos1x = [entrada.tiempo1x0Ms, entrada.tiempo1x180Ms].filter(
    (t): t is number => t !== null && Number.isFinite(t) && t >= 0,
  );
  const peorTiempo1xMs = tiempos1x.length > 0 ? Math.max(...tiempos1x) : null;
  const menorTiempo1xMs = tiempos1x.length > 0 ? Math.min(...tiempos1x) : null;

  const tiempos5x = [entrada.tiempo5xMs, tiempo5x180Ms].filter(
    (t): t is number => t !== null && Number.isFinite(t) && t >= 0,
  );
  const peorTiempo5xMs = tiempos5x.length > 0 ? Math.max(...tiempos5x) : null;
  const menorTiempo5xMs = tiempos5x.length > 0 ? Math.min(...tiempos5x) : null;

  const tieneAlgunDato =
    botonTest !== 'no_ensayado' ||
    (tensionUfV !== null && Number.isFinite(tensionUfV)) ||
    entrada.pruebaMedioIn !== 'no_ensayado' ||
    peorTiempo1xMs !== null ||
    (tiempo2xMs !== null && Number.isFinite(tiempo2xMs)) ||
    peorTiempo5xMs !== null ||
    entrada.corrienteRampaMa !== null;

  const notaNorma = entrada.limitesVerificadosUsuario
    ? 'Criterios confirmados por usuario (IEC 61008-1 / AEA 90364 / SRT 900/15)'
    : 'Tiempos y ventanas IEC 61008-1 / 61557-6 (verificar exigencias locales AEA 90364 / Res. SRT 900/15)';

  const etiquetaNoDisparo = `${formatearNumeroAr(factorNoDisparo, esPulsante ? 2 : 1)} × I_Δn`;
  const formulaResumen = esSelectivo
    ? `Tipo S (${clase}): ${etiquetaNoDisparo} no dispara; 1× ∈ [130; 500] ms; 2× ∈ [60; 200] ms; 5× ∈ [50; 150] ms; rampa ∈ [${formatearNumeroAr(factorNoDisparo, 2)}; ${formatearNumeroAr(factorRampaMax, 1)}]·I_Δn; U_f ≤ ${tensionLimiteV} V`
    : `General (${clase}): ${etiquetaNoDisparo} no dispara; 1× ≤ 300 ms; 2× ≤ 150 ms; 5× ≤ 40 ms; rampa ∈ [${formatearNumeroAr(factorNoDisparo, 2)}; ${formatearNumeroAr(factorRampaMax, 1)}]·I_Δn; U_f ≤ ${tensionLimiteV} V`;

  if (!tieneAlgunDato) {
    return {
      peorTiempo1xMs: null,
      peorTiempo5xMs: null,
      limiteMax1xMs,
      limiteMin1xMs,
      limiteMax2xMs,
      limiteMin2xMs,
      limiteMax5xMs,
      limiteMin5xMs,
      ventanaRampaMa,
      factorNoDisparo,
      verificaciones: [],
      veredictoGlobal: 'pendiente',
      etiquetaVeredicto: 'Pendiente de ensayo',
      zona: null,
      etiquetaZona: 'Pendiente de ensayo',
      resumen:
        'Elegí las características del diferencial (I_Δn, clase AC/A/F/B, General/Tipo S) y cargá los resultados del probador para ver si PASA o NO PASA.',
      hipotesis: [],
      transparencia: {
        titulo: 'Ensayo de interruptor diferencial (IEC 61008-1 / IEC 61557-6)',
        formula: formulaResumen,
        valoresUsados: [
          {
            nombre: 'Diferencial',
            valor: `I_Δn = ${entrada.sensibilidadMa} mA · Clase ${clase} · ${esSelectivo ? 'Selectivo S' : 'General'}`,
          },
          { nombre: 'Marco normativo', valor: notaNorma },
        ],
        supuestos: [
          'Para evaluar el diferencial sin sesgo, conviene ensayar con las cargas aguas abajo desconectadas (bornes de salida).',
        ],
      },
    };
  }

  const verificaciones: VerificacionEnsayoRcd[] = [];
  const fallas: HipotesisMedicion[] = [];
  const alertasDudosas: HipotesisMedicion[] = [];

  // 0. Botón Test mecánico
  if (botonTest !== 'no_ensayado') {
    if (botonTest === 'no_abre') {
      verificaciones.push({
        prueba: 'Botón Test',
        medido: 'No abre',
        criterio: 'Debe abrir',
        estado: 'no_pasa',
      });
      fallas.push({
        titulo: 'El botón de prueba mecánica (Test) no disparó el diferencial',
        explicacion:
          'Indica mecanismo trabado, resistencia interna de test dañada o ausencia de tensión en bornes de alimentación del diferencial.',
        siguienteMedicion:
          'Verificar presencia de tensión nominal en bornes de entrada; si hay tensión y el botón Test no abre, reemplazar el interruptor diferencial de inmediato.',
      });
    } else {
      verificaciones.push({
        prueba: 'Botón Test',
        medido: 'Abre OK',
        criterio: 'Debe abrir',
        estado: 'pasa',
      });
    }
  }

  // 0b. Tensión de contacto U_f durante el ensayo (IEC 61557-6)
  if (tensionUfV !== null && Number.isFinite(tensionUfV) && tensionUfV >= 0) {
    if (tensionUfV > tensionLimiteV) {
      verificaciones.push({
        prueba: 'Tensión U_f',
        medido: `${formatearNumeroAr(tensionUfV, 1)} V`,
        criterio: `≤ ${tensionLimiteV} V`,
        estado: 'no_pasa',
      });
      fallas.push({
        titulo: `Tensión de contacto U_f excede U_L (${formatearNumeroAr(tensionUfV, 1)} V > ${tensionLimiteV} V)`,
        explicacion:
          'Durante la inyección de corriente de ensayo el potencial de la masa supera el límite de seguridad (puesta a tierra R_A alta o PE abierto/defectuoso).',
        siguienteMedicion:
          'Suspender el ensayo de disparo, pasar a «Lazo Ω → PAT / Lazo Z_s» para medir R_A y verificar continuidad del conductor de protección PE.',
      });
    } else if (tensionUfV > tensionLimiteV * 0.85) {
      verificaciones.push({
        prueba: 'Tensión U_f',
        medido: `${formatearNumeroAr(tensionUfV, 1)} V`,
        criterio: `≤ ${tensionLimiteV} V`,
        estado: 'limite',
      });
      alertasDudosas.push({
        titulo: `Tensión de contacto U_f cercana al límite (${formatearNumeroAr(tensionUfV, 1)} V vs ${tensionLimiteV} V)`,
        explicacion: 'La puesta a tierra está próxima al límite tolerable para este diferencial.',
        siguienteMedicion: 'Medir resistencia de jabalina R_A con telurímetro o lazo No-Trip.',
      });
    } else {
      verificaciones.push({
        prueba: 'Tensión U_f',
        medido: `${formatearNumeroAr(tensionUfV, 1)} V`,
        criterio: `≤ ${tensionLimiteV} V`,
        estado: 'pasa',
      });
    }
  }

  // 1. Control 0,5 × I_Δn (o 0,35 × I_Δn en pulsante) — no debe disparar
  if (entrada.pruebaMedioIn === 'disparo') {
    verificaciones.push({
      prueba: etiquetaNoDisparo,
      medido: 'Disparó',
      criterio: 'No debe disparar',
      estado: 'no_pasa',
    });
    fallas.push({
      titulo: `Disparó a ${etiquetaNoDisparo} (umbral de no-actuación)`,
      explicacion:
        'Un diferencial sano no debe disparar por debajo de su umbral de no-actuación. Puede estar hipersensible/dañado o tener una fuga permanente previa sumándose a la corriente del probador.',
      siguienteMedicion:
        'Bajar todas las térmicas aguas abajo y repetir el ensayo directamente en bornes de salida del diferencial: si sigue disparando, reemplazar el ID; si deja de disparar, buscar la fuga con pinza/megóhmetro.',
    });
  } else if (entrada.pruebaMedioIn === 'no_disparo') {
    verificaciones.push({
      prueba: etiquetaNoDisparo,
      medido: 'No disparó',
      criterio: 'No debe disparar',
      estado: 'pasa',
    });
  }

  // 2. Control 1 × I_Δn (0° y 180°)
  if (peorTiempo1xMs !== null) {
    const criterio1x = esSelectivo
      ? `${limiteMin1xMs}–${limiteMax1xMs} ms`
      : `≤ ${limiteMax1xMs} ms`;
    const medido1x =
      entrada.tiempo1x0Ms !== null && entrada.tiempo1x180Ms !== null
        ? `${formatearNumeroAr(entrada.tiempo1x0Ms, 0)} / ${formatearNumeroAr(entrada.tiempo1x180Ms, 0)} ms`
        : `${formatearNumeroAr(peorTiempo1xMs, 0)} ms`;

    if (peorTiempo1xMs > limiteMax1xMs) {
      verificaciones.push({
        prueba: '1 × I_Δn (0°/180°)',
        medido: medido1x,
        criterio: criterio1x,
        estado: 'no_pasa',
      });
      fallas.push({
        titulo: `Tiempo a 1× I_Δn fuera de límite (${formatearNumeroAr(peorTiempo1xMs, 0)} ms > ${limiteMax1xMs} ms)`,
        explicacion:
          'El mecanismo de disparo tarda más que el máximo de IEC 61008-1 (compatible con bobina/relé fatigado o trabado mecánicamente).',
        siguienteMedicion:
          'Accionar el botón de test y repetir 1× 0° y 180° en bornes del diferencial; si persiste > límite, reemplazar el interruptor diferencial.',
      });
    } else if (esSelectivo && menorTiempo1xMs !== null && menorTiempo1xMs < limiteMin1xMs) {
      verificaciones.push({
        prueba: '1 × I_Δn (0°/180°)',
        medido: medido1x,
        criterio: criterio1x,
        estado: 'no_pasa',
      });
      fallas.push({
        titulo: `Diferencial selectivo S disparó demasiado rápido a 1× (${formatearNumeroAr(menorTiempo1xMs, 0)} ms < ${limiteMin1xMs} ms)`,
        explicacion:
          'Perdió el retardo selectivo mínimo: no garantizará selectividad cronométrica con los diferenciales instantáneos aguas abajo.',
        siguienteMedicion:
          'Verificar en el frente del aparato que sea efectivamente Tipo S (cuadrado con «S») y repetir sin cargas conectadas.',
      });
    } else if (peorTiempo1xMs > limiteMax1xMs * 0.85) {
      verificaciones.push({
        prueba: '1 × I_Δn (0°/180°)',
        medido: medido1x,
        criterio: criterio1x,
        estado: 'limite',
      });
      alertasDudosas.push({
        titulo: `Tiempo a 1× I_Δn cercano al límite (${formatearNumeroAr(peorTiempo1xMs, 0)} ms vs ${limiteMax1xMs} ms)`,
        explicacion:
          'Está dentro de la banda de incertidumbre operativa IEC 61557-6 (±10 %); puede envejecer fuera de norma pronto.',
        siguienteMedicion:
          'Repetir el ensayo en ambos semiciclos (0° y 180°) desconectando cargas aguas abajo.',
      });
    } else {
      verificaciones.push({
        prueba: '1 × I_Δn (0°/180°)',
        medido: medido1x,
        criterio: criterio1x,
        estado: 'pasa',
      });
    }
  }

  // 2b. Control 2 × I_Δn (opcional)
  if (tiempo2xMs !== null && Number.isFinite(tiempo2xMs) && tiempo2xMs >= 0) {
    const criterio2x = esSelectivo
      ? `${limiteMin2xMs}–${limiteMax2xMs} ms`
      : `≤ ${limiteMax2xMs} ms`;
    if (tiempo2xMs > limiteMax2xMs) {
      verificaciones.push({
        prueba: '2 × I_Δn',
        medido: `${formatearNumeroAr(tiempo2xMs, 0)} ms`,
        criterio: criterio2x,
        estado: 'no_pasa',
      });
      fallas.push({
        titulo: `Tiempo a 2× I_Δn fuera de límite (${formatearNumeroAr(tiempo2xMs, 0)} ms > ${limiteMax2xMs} ms)`,
        explicacion: 'Supera el tiempo máximo de apertura de IEC 61008-1 a doble sensibilidad.',
        siguienteMedicion: 'Repetir 2× I_Δn en bornes de salida; si persiste > límite, reemplazar.',
      });
    } else if (esSelectivo && tiempo2xMs < limiteMin2xMs) {
      verificaciones.push({
        prueba: '2 × I_Δn',
        medido: `${formatearNumeroAr(tiempo2xMs, 0)} ms`,
        criterio: criterio2x,
        estado: 'no_pasa',
      });
      fallas.push({
        titulo: `Selectivo S por debajo del retardo mínimo a 2× (${formatearNumeroAr(tiempo2xMs, 0)} ms < ${limiteMin2xMs} ms)`,
        explicacion: 'No respeta el tiempo de no-actuación de un diferencial selectivo tipo S.',
        siguienteMedicion: 'Confirmar marcación Tipo S en el frente del aparato y re-ensayar.',
      });
    } else if (tiempo2xMs > limiteMax2xMs * 0.85) {
      verificaciones.push({
        prueba: '2 × I_Δn',
        medido: `${formatearNumeroAr(tiempo2xMs, 0)} ms`,
        criterio: criterio2x,
        estado: 'limite',
      });
      alertasDudosas.push({
        titulo: `Tiempo a 2× I_Δn cercano al límite (${formatearNumeroAr(tiempo2xMs, 0)} ms vs ${limiteMax2xMs} ms)`,
        explicacion: 'Margen ajustado frente a la incertidumbre del instrumento (IEC 61557-6).',
        siguienteMedicion: 'Confirmar repitiendo en ambos semiciclos.',
      });
    } else {
      verificaciones.push({
        prueba: '2 × I_Δn',
        medido: `${formatearNumeroAr(tiempo2xMs, 0)} ms`,
        criterio: criterio2x,
        estado: 'pasa',
      });
    }
  }

  // 3. Control 5 × I_Δn (0° y opcional 180°)
  if (peorTiempo5xMs !== null) {
    const criterio5x = esSelectivo
      ? `${limiteMin5xMs}–${limiteMax5xMs} ms`
      : `≤ ${limiteMax5xMs} ms`;
    const medido5x =
      entrada.tiempo5xMs !== null && tiempo5x180Ms !== null
        ? `${formatearNumeroAr(entrada.tiempo5xMs, 0)} / ${formatearNumeroAr(tiempo5x180Ms, 0)} ms`
        : `${formatearNumeroAr(peorTiempo5xMs, 0)} ms`;

    if (peorTiempo5xMs > limiteMax5xMs) {
      verificaciones.push({
        prueba: '5 × I_Δn',
        medido: medido5x,
        criterio: criterio5x,
        estado: 'no_pasa',
      });
      fallas.push({
        titulo: `Tiempo a 5× I_Δn fuera de límite (${formatearNumeroAr(peorTiempo5xMs, 0)} ms > ${limiteMax5xMs} ms)`,
        explicacion:
          'Ante una falla franca a masa el corte demora más que el máximo previsto por IEC 61008-1.',
        siguienteMedicion:
          'Repetir el ensayo directamente en bornes del diferencial; si continúa por encima del límite, sustituir el dispositivo.',
      });
    } else if (esSelectivo && menorTiempo5xMs !== null && menorTiempo5xMs < limiteMin5xMs) {
      verificaciones.push({
        prueba: '5 × I_Δn',
        medido: medido5x,
        criterio: criterio5x,
        estado: 'no_pasa',
      });
      fallas.push({
        titulo: `Selectivo S por debajo del retardo mínimo a 5× (${formatearNumeroAr(menorTiempo5xMs, 0)} ms < ${limiteMin5xMs} ms)`,
        explicacion: 'No respeta el tiempo de no-actuación de un diferencial selectivo tipo S.',
        siguienteMedicion: 'Confirmar marcación Tipo S en el frente del diferencial y re-ensayar.',
      });
    } else if (peorTiempo5xMs > limiteMax5xMs * 0.85) {
      verificaciones.push({
        prueba: '5 × I_Δn',
        medido: medido5x,
        criterio: criterio5x,
        estado: 'limite',
      });
      alertasDudosas.push({
        titulo: `Tiempo a 5× I_Δn próximo al límite (${formatearNumeroAr(peorTiempo5xMs, 0)} ms vs ${limiteMax5xMs} ms)`,
        explicacion: 'Margen ajustado frente a la incertidumbre del probador (IEC 61557-6).',
        siguienteMedicion: 'Re-ensayar a 0° y 180° para confirmar estabilidad.',
      });
    } else {
      verificaciones.push({
        prueba: '5 × I_Δn',
        medido: medido5x,
        criterio: criterio5x,
        estado: 'pasa',
      });
    }
  }

  // 4. Control rampa (mA)
  if (entrada.corrienteRampaMa !== null && Number.isFinite(entrada.corrienteRampaMa)) {
    const criterioRampa = formatearRangoIntervaloAr(ventanaRampaMa, 'mA', 1);
    if (entrada.corrienteRampaMa < ventanaRampaMa.min) {
      verificaciones.push({
        prueba: 'Rampa',
        medido: `${formatearNumeroAr(entrada.corrienteRampaMa, 1)} mA`,
        criterio: criterioRampa,
        estado: 'no_pasa',
      });
      fallas.push({
        titulo: `Rampa por debajo de ${etiquetaNoDisparo} (${formatearNumeroAr(entrada.corrienteRampaMa, 1)} mA < ${formatearNumeroAr(ventanaRampaMa.min, 1)} mA)`,
        explicacion:
          'Indica fuga previa de fondo sumada en los circuitos o un diferencial hipersensible (causa clásica de disparos intempestivos).',
        siguienteMedicion:
          'Repetir la rampa con todas las térmicas seccionales abiertas: si la rampa vuelve a la ventana normativa, el diferencial está bien y la fuga está en la instalación.',
      });
    } else if (entrada.corrienteRampaMa > ventanaRampaMa.max) {
      verificaciones.push({
        prueba: 'Rampa',
        medido: `${formatearNumeroAr(entrada.corrienteRampaMa, 1)} mA`,
        criterio: criterioRampa,
        estado: 'no_pasa',
      });
      fallas.push({
        titulo: `Rampa por encima del máximo (${formatearNumeroAr(entrada.corrienteRampaMa, 1)} mA > ${formatearNumeroAr(ventanaRampaMa.max, 1)} mA)`,
        explicacion:
          'El diferencial requiere más corriente que la permitida por norma para disparar (pérdida de sensibilidad o saturación por componente CC).',
        siguienteMedicion:
          clase === 'AC'
            ? 'Ensayar desconectando cargas con electrónica/variadores (posible cegado por CC en ID Tipo AC; evaluar reemplazo por Tipo A/F); si persiste en vacío, reemplazar.'
            : 'Repetir la rampa en bornes de salida sin cargas conectadas; si persiste por encima del máximo, reemplazar el diferencial.',
      });
    } else {
      verificaciones.push({
        prueba: 'Rampa',
        medido: `${formatearNumeroAr(entrada.corrienteRampaMa, 1)} mA`,
        criterio: criterioRampa,
        estado: 'pasa',
      });
    }
  }

  // Ensayo parcial: si cargó solo 0° sin 180° en 1×
  const ensayoIncompleto =
    (entrada.tiempo1x0Ms !== null && entrada.tiempo1x180Ms === null) ||
    (entrada.tiempo1x0Ms === null && entrada.tiempo1x180Ms !== null);

  let zona: ZonaInterpretacion;
  let veredictoGlobal: 'pasa' | 'parcial' | 'no_pasa';
  let etiquetaVeredicto: string;
  const hipotesis: HipotesisMedicion[] = [];

  if (fallas.length > 0) {
    zona = 'claramente_fuera';
    veredictoGlobal = 'no_pasa';
    etiquetaVeredicto = 'NO PASA';
    hipotesis.push(...fallas, ...alertasDudosas);
  } else if (alertasDudosas.length > 0 || ensayoIncompleto) {
    zona = 'no_concluyente';
    veredictoGlobal = 'parcial';
    etiquetaVeredicto = 'PARCIAL / EN LÍMITE';
    hipotesis.push(...alertasDudosas);
    if (ensayoIncompleto) {
      hipotesis.push({
        titulo: 'Falta medir el semiciclo opuesto (0° y 180°)',
        explicacion:
          'IEC 61557-6 exige evaluar ambos ángulos de inicio (0° y 180°) porque un diferencial puede responder más lento en un semiciclo.',
        siguienteMedicion:
          'Completar la lectura a 1× I_Δn en el ángulo faltante y verificar no-disparo (0,5×) y 5× I_Δn.',
      });
    }
  } else {
    zona = 'compatible';
    veredictoGlobal = 'pasa';
    etiquetaVeredicto = 'PASA';
    hipotesis.push({
      titulo: 'PASA — Respuesta del diferencial compatible con IEC 61008-1',
      explicacion: `Todas las pruebas cargadas (${verificaciones.length}) cumplen las ventanas de tiempo, corriente y tensión de contacto para ID ${entrada.sensibilidadMa} mA Clase ${clase} (${esSelectivo ? 'Tipo S' : 'General'}).`,
      siguienteMedicion:
        'Si el usuario reportaba disparos intempestivos pese a que el ID pasa el ensayo, pasar a «Pinza (mA)» para medir la fuga permanente real con las cargas en marcha.',
    });
  }

  const etiquetaZona = etiquetaZonaInterpretacion(zona);
  const partesResumen = verificaciones.map((v) => `${v.prueba}: ${v.medido}`);

  const resumen =
    veredictoGlobal === 'pasa'
      ? `PASA — ID ${entrada.sensibilidadMa} mA Clase ${clase} (${esSelectivo ? 'Tipo S' : 'General'}): ${partesResumen.join(' · ')}.`
      : veredictoGlobal === 'parcial'
        ? `PARCIAL / EN LÍMITE — ID ${entrada.sensibilidadMa} mA Clase ${clase}: ${partesResumen.join(' · ')}.`
        : `NO PASA — ID ${entrada.sensibilidadMa} mA Clase ${clase}: ${fallas.length} prueba(s) fuera de IEC 61008-1 / 61557-6 (revisar fuga previa vs falla del ID).`;

  const transparencia: EntradaTransparencia = {
    titulo: 'Ensayo de interruptor diferencial (IEC 61008-1 / IEC 61557-6)',
    formula: formulaResumen,
    valoresUsados: [
      {
        nombre: 'Características ID',
        valor: `I_Δn = ${entrada.sensibilidadMa} mA · Clase ${clase} (${esPulsante ? 'ensayo CC pulsante' : 'ensayo CA senoidal'}) · ${esSelectivo ? 'Selectivo S' : 'General'} · U_L = ${tensionLimiteV} V`,
      },
      { nombre: 'Pruebas cargadas', valor: partesResumen.join(' · ') },
      { nombre: 'Ventana rampa', valor: formatearRangoIntervaloAr(ventanaRampaMa, 'mA', 1) },
      { nombre: 'Referencia normativa', valor: notaNorma },
    ],
    supuestos: [
      'Los tiempos límite y ventanas corresponden a IEC 61008-1 / IEC 61009-1 e IEC 61557-6; verificar requisitos específicos de Res. SRT 900/15 y AEA 90364.',
      'Ensayar sin desconectar cargas puede reflejar la suma de la fuga previa de la instalación más la corriente inyectada por el instrumento.',
    ],
  };

  return {
    peorTiempo1xMs,
    peorTiempo5xMs,
    limiteMax1xMs,
    limiteMin1xMs,
    limiteMax2xMs,
    limiteMin2xMs,
    limiteMax5xMs,
    limiteMin5xMs,
    ventanaRampaMa,
    factorNoDisparo,
    verificaciones,
    veredictoGlobal,
    etiquetaVeredicto,
    zona,
    etiquetaZona,
    resumen,
    hipotesis,
    transparencia,
  };
}

/**
 * Evalúa las lecturas de resistencia de aislación medidas con megóhmetro (circuito sin tensión)
 * frente al umbral editable del usuario.
 * @param entrada Tensión de ensayo, lecturas por par y referencia mínima editable.
 * @returns Diagnóstico honesto indicando qué par presenta pérdida y cómo seccionar el circuito.
 */
export function evaluarAislacionMegohmetro(
  entrada: EntradaAislacionMegohmetro,
): ResultadoAislacionMegohmetro {
  const paresCargados: Array<{ readonly nombre: string; readonly lectura: LecturaAislacionPar }> =
    [];
  if (entrada.lineaTierra) {
    paresCargados.push({ nombre: 'Línea y Tierra', lectura: entrada.lineaTierra });
  }
  if (entrada.neutroTierra) {
    paresCargados.push({ nombre: 'Neutro y Tierra', lectura: entrada.neutroTierra });
  }
  if (entrada.lineaNeutro) {
    paresCargados.push({ nombre: 'Línea y Neutro', lectura: entrada.lineaNeutro });
  }

  const notaReferencia = entrada.referenciaVerificadaUsuario
    ? `Umbral confirmado por usuario (${formatearNumeroAr(entrada.referenciaMinimaMohm, 2)} MΩ)`
    : `Referencia orientativa editable (${formatearNumeroAr(entrada.referenciaMinimaMohm, 2)} MΩ — a verificar según AEA 90364)`;

  if (paresCargados.length === 0) {
    return {
      peorPar: null,
      zona: null,
      etiquetaZona: 'Pendiente de lectura',
      resumen:
        'Ingresá al menos una lectura en MΩ (con el circuito desenergizado y cargas desconectadas).',
      hipotesis: [],
      transparencia: {
        titulo: 'Ensayo de aislación con megóhmetro',
        formula: 'Comparación de cada par medido (MΩ) frente a referencia mínima editable',
        valoresUsados: [
          { nombre: 'Tensión de ensayo', valor: `${entrada.tensionEnsayoV} V CC` },
          { nombre: 'Referencia', valor: notaReferencia },
        ],
        supuestos: [
          'El ensayo debe realizarse sin tensión y desconectando artefactos electrónicos para no dañarlos ni falsear L-N.',
        ],
      },
    };
  }

  paresCargados.sort((a, b) => a.lectura.valorMohm - b.lectura.valorMohm);
  const peor = paresCargados[0] ?? null;
  const minRef = Math.max(0.05, entrada.referenciaMinimaMohm);

  // Banda de incertidumbre del ±15 % alrededor del umbral para lecturas borde o afectadas por humedad
  const cotaSuperiorDudosa = minRef * 2;
  const valorPeor = peor?.lectura.valorMohm ?? 0;
  const esFondoEscala = peor?.lectura.mayorQueEscala ?? false;

  let zona: ZonaInterpretacion;
  const hipotesis: HipotesisMedicion[] = [];

  if ((esFondoEscala && valorPeor >= minRef) || valorPeor >= cotaSuperiorDudosa) {
    zona = 'compatible';
    hipotesis.push({
      titulo: 'Aislación medida por encima de la referencia configurada',
      explicacion: `El menor valor registrado fue ${esFondoEscala ? '> ' : ''}${formatearNumeroAr(valorPeor, 2)} MΩ en ${peor?.nombre ?? ''} a ${entrada.tensionEnsayoV} V.`,
      siguienteMedicion:
        'Si existía disparo de diferencial, ensayar también la aislación interna de los artefactos desenchufados entre sus espigas y masa.',
    });
  } else if (valorPeor < minRef * 0.85) {
    zona = 'claramente_fuera';
    if (peor?.nombre === 'Neutro y Tierra') {
      hipotesis.push({
        titulo: 'Baja aislación entre Neutro y Tierra',
        explicacion:
          'Una pérdida N–PE explica disparos del diferencial incluso con los interruptores unipolares apagados, cuando circula retorno por neutro.',
        siguienteMedicion:
          'Abrir una caja intermedia del circuito, desacoplar el empalme de neutro y volver a medir hacia tablero y hacia el fondo para acotar la mitad con pérdida.',
      });
    } else if (peor?.nombre === 'Línea y Tierra') {
      hipotesis.push({
        titulo: 'Baja aislación entre Línea y Tierra',
        explicacion:
          'Compatible con aislación lastimada contra cañería/caja metálica o ingreso de humedad en una boca o luminaria.',
        siguienteMedicion:
          'Separar retornos de llaves de efecto y seccionar el circuito en la caja central para identificar qué rama cae en MΩ.',
      });
    } else {
      hipotesis.push({
        titulo: 'Baja aislación entre Línea y Neutro (¿quedó alguna carga conectada?)',
        explicacion:
          'Entre L y N cualquier lámpara, fuente, timbre o piloto olvidado cierra circuito y hace caer la lectura a casi cero.',
        siguienteMedicion:
          'Confirmar que no quede ningún artefacto, fuente LED ni fotocélula conectada en el tramo antes de concluir pérdida entre conductores activos.',
      });
    }
  } else {
    zona = 'no_concluyente';
    hipotesis.push({
      titulo: 'Valor cercano al umbral de referencia o influido por humedad/extensión',
      explicacion: `La lectura en ${peor?.nombre ?? ''} (${formatearNumeroAr(valorPeor, 2)} MΩ) está próxima a la referencia (${formatearNumeroAr(minRef, 2)} MΩ). En tendidos largos o húmedos la resistencia total baja al sumar tramos en paralelo.`,
      siguienteMedicion:
        'Verificar el valor mínimo aplicable en AEA 90364 para esta tensión de ensayo y medir seccionando ramas para ver si un tramo puntual concentra la caída.',
    });
  }

  const etiquetaZona = etiquetaZonaInterpretacion(zona);
  const textoPeor = `${peor?.lectura.mayorQueEscala ? '>' : ''}${formatearNumeroAr(valorPeor, 2)} MΩ en ${peor?.nombre ?? ''}`;
  const resumen =
    zona === 'compatible'
      ? `Menor lectura: ${textoPeor} (${entrada.tensionEnsayoV} V) — compatible con la referencia configurada (${formatearNumeroAr(minRef, 2)} MΩ).`
      : zona === 'no_concluyente'
        ? `Menor lectura: ${textoPeor} (${entrada.tensionEnsayoV} V) — cercana al umbral configurado (${formatearNumeroAr(minRef, 2)} MΩ).`
        : `Menor lectura: ${textoPeor} (${entrada.tensionEnsayoV} V) — por debajo de la referencia configurada (${formatearNumeroAr(minRef, 2)} MΩ).`;

  const transparencia: EntradaTransparencia = {
    titulo: 'Contraste de resistencia de aislación (Megóhmetro)',
    formula: 'R_mín = mín(R_L-PE, R_N-PE, R_L-N) vs R_ref editable',
    valoresUsados: [
      { nombre: 'Tensión de ensayo', valor: `${entrada.tensionEnsayoV} V CC` },
      ...paresCargados.map((p) => ({
        nombre: p.nombre,
        valor: `${p.lectura.mayorQueEscala ? '> ' : ''}${formatearNumeroAr(p.lectura.valorMohm, 2)} MΩ`,
      })),
      { nombre: 'Referencia usada', valor: notaReferencia },
    ],
    supuestos: [
      'Circuito completamente desenergizado y cargas electrónicas desconectadas.',
      'El umbral de referencia es editable y debe contrastarse con AEA 90364.',
    ],
  };

  return {
    peorPar: peor,
    zona,
    etiquetaZona,
    resumen,
    hipotesis,
    transparencia,
  };
}
