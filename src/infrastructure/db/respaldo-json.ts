import type { CopiaRespaldoDatos } from '../../model/repositorios/interfaces.js';
import { VERSION_ESQUEMA_BD } from './indexeddb.js';

/**
 * Resultado discriminado de validar una copia de respaldo JSON importada por el usuario.
 */
export type ResultadoValidacionRespaldo =
  | { readonly ok: true; readonly datos: CopiaRespaldoDatos }
  | { readonly ok: false; readonly error: string };

/**
 * Verifica en tiempo de ejecución si un valor desconocido es un objeto plano no nulo.
 */
function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/**
 * Verifica que un arreglo contenga objetos con propiedad `id` de tipo string.
 */
function esListaConId(valor: unknown): boolean {
  if (!Array.isArray(valor)) return false;
  return valor.every((item) => esObjeto(item) && typeof item['id'] === 'string');
}

/**
 * Serializa una copia de respaldo completa en JSON legible con sangría de 2 espacios.
 * @param respaldo Datos completos de la aplicación.
 * @returns Cadena JSON lista para descargar o guardar.
 */
export function serializarRespaldoJson(respaldo: CopiaRespaldoDatos): string {
  return JSON.stringify(respaldo, null, 2);
}

/**
 * Parsea y valida estrictamente un archivo JSON de respaldo antes de sobrescribir IndexedDB.
 * No utiliza `any` y rechaza archivos de otra aplicación o esquemas corruptos.
 * @param textoJson Contenido textual del archivo JSON.
 * @returns Resultado validado o mensaje de error claro en español.
 */
export function validarYParsearRespaldoJson(textoJson: string): ResultadoValidacionRespaldo {
  let crudo: unknown;
  try {
    crudo = JSON.parse(textoJson);
  } catch {
    return { ok: false, error: 'El archivo seleccionado no contiene un JSON válido.' };
  }

  if (!esObjeto(crudo)) {
    return { ok: false, error: 'El respaldo debe ser un objeto JSON estructurado.' };
  }

  if (crudo['aplicacion'] !== 'calculadora-electrica-ieba') {
    return {
      ok: false,
      error: 'El archivo no corresponde a un respaldo de Calculadora eléctrica IEBA.',
    };
  }

  const version = crudo['versionEsquema'];
  if (
    typeof version !== 'number' ||
    !Number.isInteger(version) ||
    version < 1 ||
    version > VERSION_ESQUEMA_BD
  ) {
    return {
      ok: false,
      error: `Versión de esquema no soportada (${String(version)}). Versión máxima admitida: ${VERSION_ESQUEMA_BD}.`,
    };
  }

  const ajustes = crudo['ajustes'];
  if (!esObjeto(ajustes) || ajustes['id'] !== 'ajustes-globales') {
    return { ok: false, error: 'El bloque de ajustes del respaldo es inválido.' };
  }

  if (
    !esListaConId(crudo['instrumentos']) ||
    !esListaConId(crudo['puentes']) ||
    !esListaConId(crudo['tablas']) ||
    !esListaConId(crudo['sesiones'])
  ) {
    return {
      ok: false,
      error:
        'Faltan colecciones válidas (instrumentos, puentes, tablas o sesiones) en el respaldo.',
    };
  }

  return {
    ok: true,
    datos: crudo as unknown as CopiaRespaldoDatos,
  };
}
