import { formatearNumeroAr, formatearRangoIntervaloAr } from '../../core/formato.js';
import {
  anchoIntervalo,
  centroIntervalo,
  crearIntervalo,
  estaContenidoEn,
  seSolapan,
  type Intervalo,
} from '../../core/intervalo.js';
import {
  etiquetaZonaInterpretacion,
  type EntradaTransparencia,
  type HipotesisMedicion,
  type UmbralesDecision,
  type ZonaInterpretacion,
} from '../../core/tipos.js';
import type { FuenteIncertidumbreDominante } from './despeje.js';

/**
 * Contexto adicional que ayuda a formular sugerencias concretas según la magnitud comparada.
 */
export interface ContextoInterpretacion {
  /** Nombre legible de la magnitud evaluada (por ejemplo «Resistencia de Línea y Neutro»). */
  readonly nombreMagnitud: string;
  /** Unidad física de la magnitud (por ejemplo `'Ω'`, `'m'`, `''`). */
  readonly unidad: string;
  /** Fuente dominante de incertidumbre en la medición (si se conoce). */
  readonly fuenteDominante?: FuenteIncertidumbreDominante;
  /** Indica si la comparación es de resistencia eléctrica (habilita hipótesis físicas de obra). */
  readonly esResistencia?: boolean;
}

/**
 * Resultado honesto de comparar un intervalo medido contra un intervalo esperado.
 * Nunca utiliza afirmaciones categóricas como «está bien» ni «hay una falla».
 */
export interface ResultadoInterpretacion {
  /** Zona de clasificación: compatible, no_concluyente o claramente_fuera. */
  readonly zona: ZonaInterpretacion;
  /** Rótulo legible de la zona. */
  readonly etiquetaZona: string;
  /** Resumen honesto en lenguaje «compatible con / no compatible con». */
  readonly resumen: string;
  /** Intervalo esperado ampliado con el margen editable de decisión. */
  readonly esperadoConMargen: Intervalo;
  /** Sugerencia concreta para mejorar la discriminación (especialmente en zona no concluyente). */
  readonly sugerenciaMejora: string | null;
  /** Hipótesis técnicas plausibles, cada una con su siguiente medición de confirmación/descarte. */
  readonly hipotesis: readonly HipotesisMedicion[];
  /** Detalle transparente de la regla y umbrales aplicados. */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Traduce la fuente dominante de incertidumbre a una recomendación concreta de medición en obra.
 */
function sugerenciaSegunFuente(
  fuente: FuenteIncertidumbreDominante | undefined,
  anchoEsperado: number,
  anchoMedido: number,
): string {
  if (anchoEsperado > anchoMedido * 1.5) {
    return 'El rango de largo o temperatura esperado es más ancho que el error de medición: acotar el largo real del tendido (o medir la temperatura en el recorrido) reducirá el solapamiento.';
  }
  switch (fuente) {
    case 'repetibilidad_contactos':
      return 'La dispersión al reponer puntas/puente domina la incertidumbre: repetir al menos 5 lecturas limpiando contactos y asegurando buena presión de mordazas.';
    case 'ajuste_cero':
      return 'La deriva del cero en 2 hilos domina la incertidumbre: repetir el ajuste de cero con las puntas firmemente cortocircuitadas inmediatamente antes de cada serie o usar 4 hilos si está disponible.';
    case 'puente':
      return 'La dispersión del juego de puentes domina la incertidumbre: recalibrar el juego sobre barra patrón con 5 repeticiones o revisar los contactos del puente.';
    case 'instrumento':
      return 'La resolución/exactitud del instrumento limita la discriminación: para resistencias bajas, medir un tramo más largo o emplear un equipo de mayor resolución / 4 hilos.';
    default:
      return 'Repetir la serie con al menos 5 reposiciones de contacto y acotar el largo estimado del circuito para separar mejor ambos intervalos.';
  }
}

/**
 * Compara un intervalo medido contra uno esperado aplicando las reglas de honestidad:
 * 1. **Compatible con lo esperado**: el intervalo medido está contenido dentro del esperado ampliado por el margen editable.
 * 2. **Claramente fuera**: los intervalos son disjuntos (ni siquiera se tocan con el margen).
 * 3. **No concluyente**: se solapan parcialmente o la incertidumbre medida desborda al esperado.
 * @param medido Intervalo medido con incertidumbre expandida.
 * @param esperado Intervalo esperado por modelo físico.
 * @param umbrales Umbrales de decisión editables.
 * @param contexto Metadatos de la magnitud comparada.
 * @returns Diagnóstico honesto en tres zonas con hipótesis y próxima medición.
 */
export function evaluarCompatibilidad(
  medido: Intervalo,
  esperado: Intervalo,
  umbrales: UmbralesDecision,
  contexto: ContextoInterpretacion,
): ResultadoInterpretacion {
  const centroEsp = Math.abs(centroIntervalo(esperado));
  const margenRel = centroEsp * (Math.max(0, umbrales.margenCompatibilidadPorcentaje) / 100);
  const margenAbs =
    contexto.unidad === 'Ω' ? Math.max(0, umbrales.margenCompatibilidadAbsolutoOhm) : 0;
  const margen = Math.max(margenRel, margenAbs);

  const esperadoConMargen = crearIntervalo(esperado.min - margen, esperado.max + margen);

  let zona: ZonaInterpretacion;
  if (estaContenidoEn(medido, esperadoConMargen)) {
    zona = 'compatible';
  } else if (!seSolapan(medido, esperadoConMargen)) {
    zona = 'claramente_fuera';
  } else {
    zona = 'no_concluyente';
  }

  const etiquetaZona = etiquetaZonaInterpretacion(zona);
  const medidoPorEncima = centroIntervalo(medido) > centroIntervalo(esperado);
  const anchoEsp = anchoIntervalo(esperado);
  const anchoMed = anchoIntervalo(medido);

  let resumen: string;
  let sugerenciaMejora: string | null = null;
  const hipotesis: HipotesisMedicion[] = [];

  if (zona === 'compatible') {
    resumen = `${contexto.nombreMagnitud}: el intervalo medido (${formatearRangoIntervaloAr(medido, contexto.unidad)}) es compatible con lo esperado (${formatearRangoIntervaloAr(esperado, contexto.unidad)}).`;
    hipotesis.push({
      titulo: 'Lectura compatible con los parámetros declarados',
      explicacion:
        'Los datos no contradicen la sección, el material ni el rango de largo declarados dentro del margen configurado.',
      siguienteMedicion:
        'Verificar coherencia cruzada (relación R_PE/R_F y simetría F-N) y realizar los ensayos de seguridad reglamentarios con instrumento certificado antes de energizar.',
    });
  } else if (zona === 'no_concluyente') {
    sugerenciaMejora = sugerenciaSegunFuente(contexto.fuenteDominante, anchoEsp, anchoMed);
    resumen = `${contexto.nombreMagnitud}: resultado no concluyente porque el intervalo medido (${formatearRangoIntervaloAr(medido, contexto.unidad)}) y el esperado (${formatearRangoIntervaloAr(esperado, contexto.unidad)}) se solapan parcialmente.`;
    hipotesis.push({
      titulo: 'Solapamiento por incertidumbre de medición o rango de diseño ancho',
      explicacion:
        'Existen valores simultáneamente compatibles e incompatibles dentro de las barras de incertidumbre actuales.',
      siguienteMedicion: sugerenciaMejora,
    });
    if (contexto.esResistencia && medidoPorEncima) {
      hipotesis.push({
        titulo: 'Posible resistencia de contacto adicional moderada',
        explicacion:
          'El extremo superior medido excede lo esperado; podría deberse a borneras, empalmes o dispersión del puente.',
        siguienteMedicion:
          'Medir el mismo par desde una boca intermedia para separar si el exceso está concentrado en cabecera o distribuido en el cable.',
      });
    }
  } else {
    // Claramente fuera: intervalos disjuntos
    resumen = `${contexto.nombreMagnitud}: el intervalo medido (${formatearRangoIntervaloAr(medido, contexto.unidad)}) no es compatible con lo esperado (${formatearRangoIntervaloAr(esperado, contexto.unidad)}): ambos intervalos son disjuntos.`;
    if (contexto.esResistencia && medidoPorEncima) {
      hipotesis.push(
        {
          titulo: 'Resistencia serie adicional en empalmes, borneras o protecciones',
          explicacion:
            'Una resistencia medida mayor a la esperada suele reflejar contactos flojos, oxidados o un empalme degradado en el trayecto.',
          siguienteMedicion:
            'Medir en 2 o 3 bocas intermedias del recorrido y revisar linealidad: un salto brusco entre dos bocas ubica el empalme o bornera.',
        },
        {
          titulo: 'Sección real menor a la declarada o largo real mayor al estimado',
          explicacion:
            'Un tramo oculto con sección reducida o un recorrido más largo incrementan la resistencia de forma distribuida.',
          siguienteMedicion:
            'Comparar el largo estimado por F y N, inspeccionar el calibre en tablero/boca y controlar la relación R_PE/R_F (independiente del largo).',
        },
        {
          titulo: 'Desajuste de cero o deriva en el juego de puentes',
          explicacion:
            'En medición de 2 hilos, un cero corrido o un puente con mordazas sucias suma una constante fija a toda lectura.',
          siguienteMedicion:
            'Cortocircuitar puntas para verificar el cero y recalibrar el juego de puentes sobre barra patrón antes de repetir.',
        },
      );
    } else if (contexto.esResistencia && !medidoPorEncima) {
      hipotesis.push(
        {
          titulo: 'Sección mayor a la declarada o recorrido más corto que el estimado',
          explicacion:
            'Una resistencia medida menor a la esperada es compatible con mayor sección efectiva o menor distancia real de tendido.',
          siguienteMedicion:
            'Estimar el largo desde R_F y R_N e inspeccionar visualmente la sección en el tablero y en la boca medida.',
        },
        {
          titulo: 'Camino en paralelo no previsto (puente neutro-tierra o retorno compartido)',
          explicacion:
            'Si existe un enlace paralelo con otro conductor o cañería metálica, la resistencia medida disminuye por debajo del valor teórico.',
          siguienteMedicion:
            'Desconectar el circuito completamente en cabecera (aguas abajo del interruptor) y verificar continuidad cruzada entre pares sin puente colocado.',
        },
      );
    } else {
      hipotesis.push({
        titulo: 'Discrepancia entre relación medida y relación teórica',
        explicacion: 'Los intervalos no se solapan dentro del margen de decisión configurado.',
        siguienteMedicion:
          'Repetir la medición verificando correspondencia de conductores y revisar si algún tramo cambia de sección o material.',
      });
    }
  }

  const transparencia: EntradaTransparencia = {
    titulo: `Interpretación en 3 zonas — ${contexto.nombreMagnitud}`,
    formula:
      'Compatible si M ⊆ [E_min - m; E_max + m]; Claramente fuera si M ∩ E_m = ∅; No concluyente en caso contrario',
    valoresUsados: [
      { nombre: 'Intervalo medido (M)', valor: formatearRangoIntervaloAr(medido, contexto.unidad) },
      {
        nombre: 'Intervalo esperado (E)',
        valor: formatearRangoIntervaloAr(esperado, contexto.unidad),
      },
      {
        nombre: 'Margen editable (m)',
        valor: `${formatearNumeroAr(margen, 4)} ${contexto.unidad} (máx de ${formatearNumeroAr(umbrales.margenCompatibilidadPorcentaje, 1)} % y ${formatearNumeroAr(margenAbs, 3)} ${contexto.unidad})`,
      },
      { nombre: 'Zona resultante', valor: etiquetaZona },
    ],
    supuestos: [
      'Nunca se concluye seguridad ni ausencia de falla solo a partir de compatibilidad numérica.',
      'Los umbrales de decisión son editables en Ajustes.',
    ],
  };

  return {
    zona,
    etiquetaZona,
    resumen,
    esperadoConMargen,
    sugerenciaMejora,
    hipotesis,
    transparencia,
  };
}
