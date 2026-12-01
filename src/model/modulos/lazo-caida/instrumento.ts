import { formatearNumeroAr } from '../../core/formato.js';
import {
  combinarIncertidumbresCuadratura,
  expandirIncertidumbre,
  type Intervalo,
} from '../../core/intervalo.js';
import type { EntradaTransparencia } from '../../core/tipos.js';

/**
 * Tipo de conexión del instrumento de medición de baja resistencia / continuidad.
 */
export type TipoConexionInstrumento = '2_hilos' | '4_hilos';

/**
 * Perfil metrológico editable de un instrumento de medición en obra.
 * El instrumento inicial del usuario se modela como de 2 hilos con regulación de cero.
 */
export interface PerfilInstrumento {
  /** Identificador único del perfil. */
  readonly id: string;
  /** Nombre legible del instrumento (marca/modelo o etiqueta propia). */
  readonly nombre: string;
  /** Método de conexión (2 hilos con cero o 4 hilos Kelvin). */
  readonly tipoConexion: TipoConexionInstrumento;
  /** Resolución de pantalla en ohmios (por ejemplo 0,01 Ω o 0,001 Ω). */
  readonly resolucionOhm: number;
  /** Componente proporcional de exactitud en % de la lectura. */
  readonly exactitudPorcentaje: number;
  /** Componente fija de exactitud expresada en cuentas/dígitos de la última cifra. */
  readonly exactitudDigitos: number;
  /** Corriente nominal de ensayo en miliamperios (mA). */
  readonly corrienteEnsayoMa: number;
  /** Valor de compensación de cero registrado en ohmios (relevante en 2 hilos). */
  readonly valorCeroOhm: number;
  /** Deriva o repetibilidad estimada del ajuste de cero en ohmios (para 2 hilos). */
  readonly derivaCeroOhm: number;
  /** Notas técnicas del instrumento o fecha de última verificación. */
  readonly notas: string;
}

/**
 * Resultado del cálculo de incertidumbre atribuible al instrumento para una lectura dada.
 */
export interface ResultadoIncertidumbreInstrumento {
  /** Lectura corregida por valor de cero si corresponde (en Ω). */
  readonly lecturaNetaOhm: number;
  /** Error máximo permitido (EMP) según especificación ±(% lectura + dígitos). */
  readonly errorMaximoOhm: number;
  /** Incertidumbre estándar Tipo B del instrumento (EMP / √3). */
  readonly uInstrumentoOhm: number;
  /** Incertidumbre estándar Tipo B asociada a la estabilidad del cero (2 hilos). */
  readonly uCeroOhm: number;
  /** Incertidumbre estándar combinada del instrumento + cero. */
  readonly uCombinadaOhm: number;
  /** Intervalo expandido (k = 2) para una lectura aislada del instrumento. */
  readonly intervaloExpandido: Intervalo;
  /** Detalle transparente de la fórmula y valores usados. */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Crea el perfil inicial genérico editable de un instrumento de 2 hilos con regulación de cero.
 * @returns Perfil inicial listo para usar y personalizar en obra.
 */
export function crearPerfilInstrumentoGenerico(): PerfilInstrumento {
  return {
    id: 'instrumento-generico-2h',
    nombre: 'Instrumento genérico 2 hilos (editable)',
    tipoConexion: '2_hilos',
    resolucionOhm: 0.01,
    exactitudPorcentaje: 1.0,
    exactitudDigitos: 2,
    corrienteEnsayoMa: 200,
    valorCeroOhm: 0,
    derivaCeroOhm: 0.01,
    notas: 'Perfil genérico inicial: cargar exactitud y resolución del manual de tu equipo.',
  };
}

/**
 * Evalúa la incertidumbre estándar Tipo B del instrumento según GUM (distribución rectangular)
 * para una lectura medida en ohmios.
 * @param lecturaOhm Lectura indicada en el instrumento (en Ω).
 * @param perfil Perfil metrológico del instrumento.
 * @param restarCeroSi2Hilos Si es true y el equipo es de 2 hilos, descuenta `valorCeroOhm` cuando el equipo no lo resta internamente.
 * @returns Desglose metrológico e intervalo expandido (k = 2).
 */
export function calcularIncertidumbreInstrumento(
  lecturaOhm: number,
  perfil: PerfilInstrumento,
  restarCeroSi2Hilos = false,
): ResultadoIncertidumbreInstrumento {
  if (!Number.isFinite(lecturaOhm)) {
    throw new RangeError('La lectura en ohmios debe ser un número finito.');
  }
  if (perfil.resolucionOhm <= 0 || !Number.isFinite(perfil.resolucionOhm)) {
    throw new RangeError('La resolución del instrumento debe ser mayor que cero.');
  }

  const ceroAplicado =
    restarCeroSi2Hilos && perfil.tipoConexion === '2_hilos' ? perfil.valorCeroOhm : 0;
  const lecturaNetaOhm = lecturaOhm - ceroAplicado;

  const componentePorcentual =
    Math.abs(lecturaOhm) * (Math.max(0, perfil.exactitudPorcentaje) / 100);
  const componenteDigitos = Math.max(0, perfil.exactitudDigitos) * perfil.resolucionOhm;
  const errorMaximoOhm = componentePorcentual + componenteDigitos;

  // Distribución rectangular para límite de especificación del fabricante: u = EMP / √3
  const uInstrumentoOhm = errorMaximoOhm / Math.sqrt(3);

  // En 2 hilos existe incertidumbre residual por repetibilidad/deriva del ajuste de cero
  const uCeroOhm =
    perfil.tipoConexion === '2_hilos' ? Math.max(0, perfil.derivaCeroOhm) / Math.sqrt(3) : 0;

  const uCombinadaOhm = combinarIncertidumbresCuadratura([uInstrumentoOhm, uCeroOhm]);
  const intervaloExpandido = expandirIncertidumbre(lecturaNetaOhm, uCombinadaOhm, 2);

  const transparencia: EntradaTransparencia = {
    titulo: 'Incertidumbre del instrumento (GUM Tipo B)',
    formula: 'EMP = |R|·(% / 100) + dígitos·res; u_inst = EMP / √3; u_cero = deriva_cero / √3',
    valoresUsados: [
      { nombre: 'Instrumento', valor: perfil.nombre },
      {
        nombre: 'Conexión / I ensayo',
        valor: `${perfil.tipoConexion === '2_hilos' ? '2 hilos' : '4 hilos'} · ${formatearNumeroAr(perfil.corrienteEnsayoMa, 0)} mA`,
      },
      { nombre: 'Lectura', valor: `${formatearNumeroAr(lecturaOhm, 3)} Ω` },
      {
        nombre: 'Exactitud',
        valor: `±(${formatearNumeroAr(perfil.exactitudPorcentaje, 2)} % + ${formatearNumeroAr(perfil.exactitudDigitos, 0)} díg. · ${formatearNumeroAr(perfil.resolucionOhm, 4)} Ω)`,
      },
      { nombre: 'EMP', valor: `±${formatearNumeroAr(errorMaximoOhm, 4)} Ω` },
      { nombre: 'u_inst', valor: `${formatearNumeroAr(uInstrumentoOhm, 4)} Ω` },
      { nombre: 'u_cero', valor: `${formatearNumeroAr(uCeroOhm, 4)} Ω` },
    ],
    supuestos: [
      'Se modela el error máximo especificado por el fabricante con distribución rectangular (divisor √3).',
      perfil.tipoConexion === '2_hilos'
        ? 'En 2 hilos se incluye la deriva residual del ajuste de cero y resistencia de contacto de puntas.'
        : 'En 4 hilos (Kelvin) se desprecia la deriva de puntas de corriente en el cero.',
    ],
  };

  return {
    lecturaNetaOhm,
    errorMaximoOhm,
    uInstrumentoOhm,
    uCeroOhm,
    uCombinadaOhm,
    intervaloExpandido,
    transparencia,
  };
}
