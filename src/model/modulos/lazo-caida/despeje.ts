import { formatearCentroMasMenosAr, formatearNumeroAr } from '../../core/formato.js';
import {
  combinarIncertidumbresCuadratura,
  estadisticasMuestra,
  expandirIncertidumbre,
  factorStudent95,
  type Intervalo,
} from '../../core/intervalo.js';
import {
  etiquetaConductor,
  etiquetaParConductores,
  type EntradaTransparencia,
  type IdConductor,
  type ParConductores,
} from '../../core/tipos.js';
import { calcularIncertidumbreInstrumento, type PerfilInstrumento } from './instrumento.js';
import type { JuegoPuente } from './puentes.js';

/**
 * Fuente principal que explica la mayor fracción de la incertidumbre de una medición.
 */
export type FuenteIncertidumbreDominante =
  'repetibilidad_contactos' | 'instrumento' | 'ajuste_cero' | 'puente' | 'equilibrada';

/**
 * Entrada de una medición de resistencia de lazo de un par de conductores desenergizados.
 */
export interface MedicionParEntrada {
  /** Par de conductores efectivamente conectado (por ejemplo «Línea y Neutro»). */
  readonly par: ParConductores;
  /** Lecturas en ohmios repetidas reponiendo el contacto/puente. */
  readonly lecturasOhm: readonly number[];
  /** Juego de puentes utilizado en el extremo lejano (null si no corresponde descontar puente). */
  readonly puente: JuegoPuente | null;
  /** Si el equipo de 2 hilos no resta internamente su valor de cero, se descuenta por software. */
  readonly restarCeroInstrumento?: boolean;
}

/**
 * Resultado metrológico de procesar las repeticiones de un par de conductores.
 */
export interface ResultadoParMedido {
  /** Par de conductores medido. */
  readonly par: ParConductores;
  /** Cantidad de repeticiones registradas. */
  readonly cantidadLecturas: number;
  /** Media bruta antes de descontar puente y cero (en Ω). */
  readonly mediaBrutaOhm: number;
  /** Resistencia neta del lazo descontado el puente calibrado (en Ω). */
  readonly mediaNetaOhm: number;
  /** Incertidumbre estándar Tipo A por repetibilidad de contactos (en Ω). */
  readonly uRepetibilidadOhm: number;
  /** Incertidumbre estándar Tipo B atribuible al instrumento (en Ω). */
  readonly uInstrumentoOhm: number;
  /** Incertidumbre estándar Tipo B atribuible al ajuste de cero en 2 hilos (en Ω). */
  readonly uCeroOhm: number;
  /** Incertidumbre estándar atribuible a la dispersión del juego de puentes (en Ω). */
  readonly uPuenteOhm: number;
  /** Incertidumbre estándar combinada total u_c (en Ω). */
  readonly uCombinadaOhm: number;
  /** Factor de cobertura aplicado (k = 2 o t_95 efectivo cuando domina muestra pequeña). */
  readonly factorCobertura: number;
  /** Intervalo expandido neto de resistencia del par (en Ω). */
  readonly intervaloOhm: Intervalo;
  /** Fuente de incertidumbre predominante para guiar qué mejorar en obra. */
  readonly fuenteDominante: FuenteIncertidumbreDominante;
  /** Avisos de calidad metrológica (por ejemplo falta de repeticiones o valor negativo). */
  readonly avisos: readonly string[];
  /** Registro para el panel de transparencia. */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Resistencia individual despejada de un conductor mediante la tríada de tres pares.
 */
export interface ResistenciaConductorDespejada {
  /** Identificador del conductor despejado. */
  readonly conductor: IdConductor;
  /** Valor central despejado en ohmios. */
  readonly valorCentralOhm: number;
  /** Incertidumbre estándar combinada propagada (en Ω). */
  readonly uCombinadaOhm: number;
  /** Intervalo expandido (k = 2) en ohmios. */
  readonly intervaloOhm: Intervalo;
  /** Indica si el intervalo alcanza valores menores o iguales a 0 Ω por ruido/incertidumbre. */
  readonly incluyeNoPositivos: boolean;
}

/**
 * Resultado completo del despeje algebraico de tres conductores a partir de tres sumas medidas.
 */
export interface ResultadoDespejeTriada {
  /** Los tres conductores despejados en orden canónico de la tríada. */
  readonly conductores: readonly [IdConductor, IdConductor, IdConductor];
  /** Resultados individuales indexados por identificador de conductor. */
  readonly porConductor: Readonly<Partial<Record<IdConductor, ResistenciaConductorDespejada>>>;
  /** Resultados procesados de los tres pares medidos que alimentaron el despeje. */
  readonly paresMedidos: readonly [ResultadoParMedido, ResultadoParMedido, ResultadoParMedido];
  /** Fuente de incertidumbre más influyente en el despeje. */
  readonly fuenteDominante: FuenteIncertidumbreDominante;
  /** Avisos detectados durante el despeje. */
  readonly avisos: readonly string[];
  /** Registro para el panel de transparencia. */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Identifica la componente que más aporta a la varianza total de incertidumbre.
 */
function detectarFuenteDominante(
  uRep: number,
  uInst: number,
  uCero: number,
  uPuente: number,
): FuenteIncertidumbreDominante {
  const varianzas: readonly { readonly id: FuenteIncertidumbreDominante; readonly v: number }[] = [
    { id: 'repetibilidad_contactos', v: uRep * uRep },
    { id: 'instrumento', v: uInst * uInst },
    { id: 'ajuste_cero', v: uCero * uCero },
    { id: 'puente', v: uPuente * uPuente },
  ];
  const total = varianzas.reduce((acc, item) => acc + item.v, 0);
  if (total === 0) return 'equilibrada';
  const ordenada = [...varianzas].sort((x, y) => y.v - x.v);
  const mayor = ordenada[0];
  if (mayor && mayor.v / total >= 0.45) {
    return mayor.id;
  }
  return 'equilibrada';
}

/**
 * Procesa las lecturas repetidas de un par de conductores, descuenta el juego de puentes calibrado
 * y propaga las incertidumbres Tipo A (contactos) y Tipo B (instrumento, cero, puente).
 * @param entrada Datos de la medición del par.
 * @param perfil Perfil metrológico del instrumento utilizado.
 * @returns Resultado metrológico completo del par medido.
 */
export function procesarMedicionPar(
  entrada: MedicionParEntrada,
  perfil: PerfilInstrumento,
): ResultadoParMedido {
  if (entrada.par.a === entrada.par.b) {
    throw new RangeError('Un par de conductores debe estar formado por dos conductores distintos.');
  }
  const stats = estadisticasMuestra(entrada.lecturasOhm);
  const inst = calcularIncertidumbreInstrumento(
    stats.media,
    perfil,
    entrada.restarCeroInstrumento ?? false,
  );

  const valorPuente = entrada.puente ? entrada.puente.resistenciaActualOhm : 0;
  const uPuenteOhm = entrada.puente ? Math.max(0, entrada.puente.dispersionActualOhm) : 0;
  const mediaNetaOhm = inst.lecturaNetaOhm - valorPuente;

  // Si hubo una sola lectura, no se puede estimar dispersión Tipo A: se emite aviso explícito.
  const uRepetibilidadOhm = stats.incertidumbreTipoA;
  const uCombinadaOhm = combinarIncertidumbresCuadratura([
    uRepetibilidadOhm,
    inst.uInstrumentoOhm,
    inst.uCeroOhm,
    uPuenteOhm,
  ]);

  // Factor de cobertura: k = 2 en general; si domina una muestra pequeña (n >= 2 y n <= 5)
  // usamos un factor efectivo conservador acotado entre 2 y t_95 para reflejar pocas repeticiones.
  const fraccionTipoA =
    uCombinadaOhm > 0
      ? (uRepetibilidadOhm * uRepetibilidadOhm) / (uCombinadaOhm * uCombinadaOhm)
      : 0;
  const factorCobertura =
    stats.n >= 2 && fraccionTipoA > 0.5
      ? Math.min(
          3.5,
          Math.max(2, factorStudent95(stats.n - 1) * fraccionTipoA + 2 * (1 - fraccionTipoA)),
        )
      : 2;

  const intervaloOhm = expandirIncertidumbre(mediaNetaOhm, uCombinadaOhm, factorCobertura);
  const fuenteDominante = detectarFuenteDominante(
    uRepetibilidadOhm,
    inst.uInstrumentoOhm,
    inst.uCeroOhm,
    uPuenteOhm,
  );

  const avisos: string[] = [];
  if (stats.n < 3) {
    avisos.push(
      `Solo se registró ${stats.n} lectura${stats.n === 1 ? '' : 's'} en ${etiquetaParConductores(entrada.par)}. Repetir al menos 3 veces reponiendo puntas/puente permite cuantificar la dispersión de contacto.`,
    );
  }
  if (mediaNetaOhm <= 0) {
    avisos.push(
      `La resistencia neta de ${etiquetaParConductores(entrada.par)} resultó ≤ 0 Ω tras descontar el puente. Revisá la calibración del puente y el ajuste de cero del instrumento.`,
    );
  }

  const transparencia: EntradaTransparencia = {
    titulo: `Medición de par ${etiquetaParConductores(entrada.par)}`,
    formula:
      'R_par = media(R_i) - R_puente;  u_c = √(u_rep² + u_inst² + u_cero² + u_puente²);  U = k · u_c',
    valoresUsados: [
      {
        nombre: 'Lecturas (n)',
        valor: `${stats.n} (${entrada.lecturasOhm.map((v) => formatearNumeroAr(v, 3)).join('; ')}) Ω`,
      },
      { nombre: 'Media bruta', valor: `${formatearNumeroAr(stats.media, 4)} Ω` },
      {
        nombre: 'Puente descontado',
        valor: entrada.puente
          ? `${entrada.puente.nombre}: ${formatearNumeroAr(valorPuente, 4)} ± ${formatearNumeroAr(uPuenteOhm, 4)} Ω`
          : 'Sin descuento de puente (0 Ω)',
      },
      {
        nombre: 'u_rep / u_inst / u_cero / u_puente',
        valor: `${formatearNumeroAr(uRepetibilidadOhm, 4)} / ${formatearNumeroAr(inst.uInstrumentoOhm, 4)} / ${formatearNumeroAr(inst.uCeroOhm, 4)} / ${formatearNumeroAr(uPuenteOhm, 4)} Ω`,
      },
      {
        nombre: 'Resultado expandido',
        valor: `${formatearCentroMasMenosAr(intervaloOhm, 'Ω')} (k = ${formatearNumeroAr(factorCobertura, 2)})`,
      },
    ],
    supuestos: [
      'Medición realizada con el circuito desenergizado y ausencia de tensión verificada.',
      'Componentes Tipo A y Tipo B tratadas como no correlacionadas.',
    ],
  };

  return {
    par: entrada.par,
    cantidadLecturas: stats.n,
    mediaBrutaOhm: stats.media,
    mediaNetaOhm,
    uRepetibilidadOhm,
    uInstrumentoOhm: inst.uInstrumentoOhm,
    uCeroOhm: inst.uCeroOhm,
    uPuenteOhm,
    uCombinadaOhm,
    factorCobertura,
    intervaloOhm,
    fuenteDominante,
    avisos,
    transparencia,
  };
}

/**
 * Clave canónica independiente del orden para un par de conductores (`a-b` equivale a `b-a`).
 */
function clavePar(par: ParConductores): string {
  return par.a < par.b ? `${par.a}|${par.b}` : `${par.b}|${par.a}`;
}

/**
 * Verifica que tres pares formen un triángulo cerrado de tres conductores distintos `{A, B, C}`
 * y despeja la resistencia individual de cada conductor:
 * - `R_A = (R_AB + R_AC - R_BC) / 2`
 * - `R_B = (R_AB + R_BC - R_AC) / 2`
 * - `R_C = (R_AC + R_BC - R_AB) / 2`
 * Propagando la incertidumbre combinada `u(R_k) = 0,5 · √(u_AB² + u_AC² + u_BC²)`.
 *
 * Funciona de forma general para cualquier tríada (por ejemplo `{L, N, PE}`, `{L1, N, PE}`, `{L1, L2, PE}`, `{L1, L2, L3}`).
 * @param p1 Primer par medido.
 * @param p2 Segundo par medido.
 * @param p3 Tercer par medido.
 * @returns Resultado despejado por conductor con propagación de incertidumbre y transparencia.
 */
export function despejarTriadaConductores(
  p1: ResultadoParMedido,
  p2: ResultadoParMedido,
  p3: ResultadoParMedido,
): ResultadoDespejeTriada {
  const pares: readonly [ResultadoParMedido, ResultadoParMedido, ResultadoParMedido] = [p1, p2, p3];
  const conjuntoConductores = new Set<IdConductor>();
  const mapaPares = new Map<string, ResultadoParMedido>();

  for (const par of pares) {
    conjuntoConductores.add(par.par.a);
    conjuntoConductores.add(par.par.b);
    mapaPares.set(clavePar(par.par), par);
  }

  if (conjuntoConductores.size !== 3 || mapaPares.size !== 3) {
    throw new RangeError(
      'Para despejar cada conductor se necesitan tres pares distintos que cierren un triángulo de 3 conductores (por ejemplo L-N, L-PE y N-PE).',
    );
  }

  const lista = Array.from(conjuntoConductores);
  const cA = lista[0];
  const cB = lista[1];
  const cC = lista[2];
  if (!cA || !cB || !cC) {
    throw new RangeError('Tríada de conductores incompleta.');
  }

  const rAB = mapaPares.get(clavePar({ a: cA, b: cB }));
  const rAC = mapaPares.get(clavePar({ a: cA, b: cC }));
  const rBC = mapaPares.get(clavePar({ a: cB, b: cC }));
  if (!rAB || !rAC || !rBC) {
    throw new RangeError(
      'Los tres pares no forman un triángulo completo entre los tres conductores.',
    );
  }

  const a = rAB.mediaNetaOhm;
  const b = rAC.mediaNetaOhm;
  const c = rBC.mediaNetaOhm;

  const valA = (a + b - c) / 2;
  const valB = (a + c - b) / 2;
  const valC = (b + c - a) / 2;

  // Propagación analítica GUM para combinación lineal con coeficientes ±1/2:
  // u(R_k) = (1/2) · √(u_a² + u_b² + u_c²)
  const uDespeje =
    0.5 *
    combinarIncertidumbresCuadratura([rAB.uCombinadaOhm, rAC.uCombinadaOhm, rBC.uCombinadaOhm]);
  const kDespeje = Math.max(rAB.factorCobertura, rAC.factorCobertura, rBC.factorCobertura);

  const construirConductor = (
    conductor: IdConductor,
    valor: number,
  ): ResistenciaConductorDespejada => {
    const intervaloOhm = expandirIncertidumbre(valor, uDespeje, kDespeje);
    return {
      conductor,
      valorCentralOhm: valor,
      uCombinadaOhm: uDespeje,
      intervaloOhm,
      incluyeNoPositivos: intervaloOhm.min <= 0,
    };
  };

  const resA = construirConductor(cA, valA);
  const resB = construirConductor(cB, valB);
  const resC = construirConductor(cC, valC);

  const porConductor: Partial<Record<IdConductor, ResistenciaConductorDespejada>> = {
    [cA]: resA,
    [cB]: resB,
    [cC]: resC,
  };

  const avisos: string[] = [...rAB.avisos, ...rAC.avisos, ...rBC.avisos];
  for (const res of [resA, resB, resC]) {
    if (res.incluyeNoPositivos) {
      avisos.push(
        `El intervalo despejado de ${etiquetaConductor(res.conductor)} (${formatearCentroMasMenosAr(res.intervaloOhm, 'Ω')}) alcanza valores ≤ 0 Ω. El ruido de contacto, el cero o la resolución superan la señal de ese conductor.`,
      );
    }
  }

  const fuenteDominante = detectarFuenteDominante(
    combinarIncertidumbresCuadratura([
      rAB.uRepetibilidadOhm,
      rAC.uRepetibilidadOhm,
      rBC.uRepetibilidadOhm,
    ]),
    combinarIncertidumbresCuadratura([
      rAB.uInstrumentoOhm,
      rAC.uInstrumentoOhm,
      rBC.uInstrumentoOhm,
    ]),
    combinarIncertidumbresCuadratura([rAB.uCeroOhm, rAC.uCeroOhm, rBC.uCeroOhm]),
    combinarIncertidumbresCuadratura([rAB.uPuenteOhm, rAC.uPuenteOhm, rBC.uPuenteOhm]),
  );

  const transparencia: EntradaTransparencia = {
    titulo: `Despeje individual de tríada (${etiquetaConductor(cA)}, ${etiquetaConductor(cB)}, ${etiquetaConductor(cC)})`,
    formula:
      'R_A = (a + b - c)/2;  R_B = (a + c - b)/2;  R_C = (b + c - a)/2;  u(R_k) = ½·√(u_a² + u_b² + u_c²)',
    valoresUsados: [
      {
        nombre: `a (${etiquetaParConductores(rAB.par)})`,
        valor: formatearCentroMasMenosAr(rAB.intervaloOhm, 'Ω'),
      },
      {
        nombre: `b (${etiquetaParConductores(rAC.par)})`,
        valor: formatearCentroMasMenosAr(rAC.intervaloOhm, 'Ω'),
      },
      {
        nombre: `c (${etiquetaParConductores(rBC.par)})`,
        valor: formatearCentroMasMenosAr(rBC.intervaloOhm, 'Ω'),
      },
      {
        nombre: `R(${etiquetaConductor(cA)})`,
        valor: formatearCentroMasMenosAr(resA.intervaloOhm, 'Ω'),
      },
      {
        nombre: `R(${etiquetaConductor(cB)})`,
        valor: formatearCentroMasMenosAr(resB.intervaloOhm, 'Ω'),
      },
      {
        nombre: `R(${etiquetaConductor(cC)})`,
        valor: formatearCentroMasMenosAr(resC.intervaloOhm, 'Ω'),
      },
    ],
    supuestos: [
      'Las tres mediciones de par se asumen independientes y realizadas a temperatura comparable.',
      'La propagación en cuadratura explica que reducir la dispersión en cualquiera de los tres pares mejora el despeje de los tres conductores.',
    ],
  };

  return {
    conductores: [cA, cB, cC],
    porConductor,
    paresMedidos: pares,
    fuenteDominante,
    avisos,
    transparencia,
  };
}
