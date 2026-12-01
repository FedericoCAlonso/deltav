/**
 * Intervalo cerrado `[min, max]` que representa una magnitud física con cota inferior y superior.
 * Se garantiza la invariante `min <= max` mediante las funciones constructoras.
 */
export interface Intervalo {
  /** Cota inferior del intervalo. */
  readonly min: number;
  /** Cota superior del intervalo. */
  readonly max: number;
}

/**
 * Resumen estadístico de una serie de lecturas repetidas (evaluación Tipo A según GUM).
 */
export interface EstadisticasMuestra {
  /** Cantidad de lecturas válidas. */
  readonly n: number;
  /** Promedio aritmético de las lecturas. */
  readonly media: number;
  /** Desvío estándar muestral (con denominador n - 1, o 0 si n < 2). */
  readonly desvioEstandar: number;
  /** Incertidumbre estándar Tipo A de la media (s / sqrt(n)). */
  readonly incertidumbreTipoA: number;
  /** Amplitud total observada (máximo menos mínimo). */
  readonly rango: number;
}

/**
 * Tabla de cuantiles bilaterales t de Student al 95 % de confianza (t_{0,975, ν})
 * para grados de libertad ν = 1..30, empleada para muestras pequeñas en obra.
 */
const TABLA_T_STUDENT_95: Readonly<Record<number, number>> = {
  1: 12.706,
  2: 4.303,
  3: 3.182,
  4: 2.776,
  5: 2.571,
  6: 2.447,
  7: 2.365,
  8: 2.306,
  9: 2.262,
  10: 2.228,
  11: 2.201,
  12: 2.179,
  13: 2.16,
  14: 2.145,
  15: 2.131,
  16: 2.12,
  17: 2.11,
  18: 2.101,
  19: 2.093,
  20: 2.086,
  21: 2.08,
  22: 2.074,
  23: 2.069,
  24: 2.064,
  25: 2.06,
  26: 2.056,
  27: 2.052,
  28: 2.048,
  29: 2.045,
  30: 2.042,
};

/**
 * Devuelve el factor de cobertura t de Student al 95 % para un número entero de grados de libertad.
 * @param gradosLibertad Grados de libertad (ν = n - 1).
 * @returns Factor t_{0,975, ν}; para ν > 30 devuelve 1,96.
 */
export function factorStudent95(gradosLibertad: number): number {
  if (!Number.isFinite(gradosLibertad) || gradosLibertad < 1) {
    return 2;
  }
  const entero = Math.floor(gradosLibertad);
  return TABLA_T_STUDENT_95[entero] ?? 1.96;
}

/**
 * Construye un intervalo válido asegurando `min <= max` y valores finitos.
 * @param a Primer extremo numérico.
 * @param b Segundo extremo numérico.
 * @returns Intervalo cerrado normalizado.
 */
export function crearIntervalo(a: number, b: number): Intervalo {
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    throw new RangeError('Los extremos del intervalo deben ser números finitos.');
  }
  return a <= b ? { min: a, max: b } : { min: b, max: a };
}

/**
 * Construye un intervalo degenerado de ancho nulo centrado en un valor exacto.
 * @param valor Valor puntual.
 * @returns Intervalo `[valor, valor]`.
 */
export function intervaloPuntual(valor: number): Intervalo {
  return crearIntervalo(valor, valor);
}

/**
 * Construye un intervalo simétrico `[centro - semiAncho, centro + semiAncho]`.
 * @param centro Valor central.
 * @param semiAncho Incertidumbre expandida o semi-ancho (se toma su valor absoluto).
 * @returns Intervalo simétrico cerrado.
 */
export function intervaloSimetrico(centro: number, semiAncho: number): Intervalo {
  const delta = Math.abs(semiAncho);
  return crearIntervalo(centro - delta, centro + delta);
}

/**
 * Devuelve el punto medio (centro) de un intervalo.
 * @param intervalo Intervalo de entrada.
 * @returns Valor central `(min + max) / 2`.
 */
export function centroIntervalo(intervalo: Intervalo): number {
  return (intervalo.min + intervalo.max) / 2;
}

/**
 * Devuelve el semi-ancho `(max - min) / 2` de un intervalo.
 * @param intervalo Intervalo de entrada.
 * @returns Semi-ancho no negativo.
 */
export function semiAnchoIntervalo(intervalo: Intervalo): number {
  return (intervalo.max - intervalo.min) / 2;
}

/**
 * Devuelve el ancho total `max - min` de un intervalo.
 * @param intervalo Intervalo de entrada.
 * @returns Ancho no negativo.
 */
export function anchoIntervalo(intervalo: Intervalo): number {
  return intervalo.max - intervalo.min;
}

/**
 * Indica si un valor escalar pertenece al intervalo cerrado `[min, max]`.
 * @param intervalo Intervalo a consultar.
 * @param valor Valor escalar.
 * @returns `true` si `min <= valor <= max`.
 */
export function contieneValor(intervalo: Intervalo, valor: number): boolean {
  return valor >= intervalo.min && valor <= intervalo.max;
}

/**
 * Indica si dos intervalos cerrados tienen intersección no vacía.
 * @param a Primer intervalo.
 * @param b Segundo intervalo.
 * @returns `true` si comparten al menos un punto.
 */
export function seSolapan(a: Intervalo, b: Intervalo): boolean {
  return a.min <= b.max && b.min <= a.max;
}

/**
 * Indica si el intervalo `interno` está completamente contenido dentro de `externo`.
 * @param interno Intervalo candidato a subconjunto.
 * @param externo Intervalo contenedor.
 * @returns `true` si `interno.min >= externo.min` y `interno.max <= externo.max`.
 */
export function estaContenidoEn(interno: Intervalo, externo: Intervalo): boolean {
  return interno.min >= externo.min && interno.max <= externo.max;
}

/**
 * Calcula la intersección de dos intervalos, o `null` si son disjuntos.
 * @param a Primer intervalo.
 * @param b Segundo intervalo.
 * @returns Intervalo intersección o `null`.
 */
export function intersectarIntervalos(a: Intervalo, b: Intervalo): Intervalo | null {
  const min = Math.max(a.min, b.min);
  const max = Math.min(a.max, b.max);
  return min <= max ? { min, max } : null;
}

/**
 * Suma dos intervalos con aritmética estricta de intervalos: `[a.min + b.min, a.max + b.max]`.
 * @param a Primer sumando.
 * @param b Segundo sumando.
 * @returns Intervalo suma.
 */
export function sumarIntervalos(a: Intervalo, b: Intervalo): Intervalo {
  return crearIntervalo(a.min + b.min, a.max + b.max);
}

/**
 * Resta dos intervalos con aritmética estricta de intervalos: `[a.min - b.max, a.max - b.min]`.
 * @param a Minuendo.
 * @param b Sustraendo.
 * @returns Intervalo diferencia.
 */
export function restarIntervalos(a: Intervalo, b: Intervalo): Intervalo {
  return crearIntervalo(a.min - b.max, a.max - b.min);
}

/**
 * Multiplica dos intervalos evaluando los cuatro productos extremos.
 * @param a Primer factor.
 * @param b Segundo factor.
 * @returns Intervalo producto exacto.
 */
export function multiplicarIntervalos(a: Intervalo, b: Intervalo): Intervalo {
  const productos = [a.min * b.min, a.min * b.max, a.max * b.min, a.max * b.max];
  return crearIntervalo(Math.min(...productos), Math.max(...productos));
}

/**
 * Divide el intervalo `numerador` por el intervalo `denominador`.
 * Lanza un error si el denominador incluye el cero.
 * @param numerador Dividendo.
 * @param denominador Divisor (no debe contener 0).
 * @returns Intervalo cociente.
 */
export function dividirIntervalos(numerador: Intervalo, denominador: Intervalo): Intervalo {
  if (denominador.min <= 0 && denominador.max >= 0) {
    throw new RangeError('No se puede dividir por un intervalo que contiene al cero.');
  }
  const reciproco = crearIntervalo(1 / denominador.max, 1 / denominador.min);
  return multiplicarIntervalos(numerador, reciproco);
}

/**
 * Multiplica un intervalo por una constante escalar exacta.
 * @param intervalo Intervalo de entrada.
 * @param factor Escalar finito.
 * @returns Intervalo escalado.
 */
export function escalarIntervalo(intervalo: Intervalo, factor: number): Intervalo {
  return crearIntervalo(intervalo.min * factor, intervalo.max * factor);
}

/**
 * Calcula estadísticas muestrales Tipo A para una serie de lecturas repetidas.
 * @param valores Lista no vacía de lecturas numéricas finitas.
 * @returns Resumen estadístico GUM Tipo A.
 */
export function estadisticasMuestra(valores: readonly number[]): EstadisticasMuestra {
  if (valores.length === 0) {
    throw new RangeError('Se requiere al menos una lectura para calcular estadísticas.');
  }
  for (const v of valores) {
    if (!Number.isFinite(v)) {
      throw new RangeError('Todas las lecturas deben ser números finitos.');
    }
  }
  const n = valores.length;
  const suma = valores.reduce((acc, v) => acc + v, 0);
  const media = suma / n;
  const min = Math.min(...valores);
  const max = Math.max(...valores);
  const rango = max - min;

  if (n < 2) {
    return {
      n,
      media,
      desvioEstandar: 0,
      incertidumbreTipoA: 0,
      rango: 0,
    };
  }

  const sumaCuadrados = valores.reduce((acc, v) => acc + (v - media) ** 2, 0);
  const desvioEstandar = Math.sqrt(sumaCuadrados / (n - 1));
  const incertidumbreTipoA = desvioEstandar / Math.sqrt(n);

  return {
    n,
    media,
    desvioEstandar,
    incertidumbreTipoA,
    rango,
  };
}

/**
 * Combina incertidumbres estándar independientes en cuadratura (raíz de la suma de cuadrados).
 * @param componentes Lista de incertidumbres estándar (no negativas).
 * @returns Incertidumbre estándar combinada u_c.
 */
export function combinarIncertidumbresCuadratura(componentes: readonly number[]): number {
  let sumaCuadrados = 0;
  for (const u of componentes) {
    if (!Number.isFinite(u)) {
      throw new RangeError('Las componentes de incertidumbre deben ser finitas.');
    }
    sumaCuadrados += u * u;
  }
  return Math.sqrt(sumaCuadrados);
}

/**
 * Expande una incertidumbre estándar con factor de cobertura k (por defecto k = 2, ~95 %)
 * y devuelve el intervalo simétrico resultante.
 * @param centro Valor central estimado.
 * @param incertidumbreCombinada Incertidumbre estándar combinada u_c.
 * @param k Factor de cobertura (por defecto 2).
 * @returns Intervalo `[centro - k*u_c, centro + k*u_c]`.
 */
export function expandirIncertidumbre(
  centro: number,
  incertidumbreCombinada: number,
  k = 2,
): Intervalo {
  return intervaloSimetrico(centro, Math.abs(incertidumbreCombinada) * Math.abs(k));
}
