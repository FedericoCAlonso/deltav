import { centroIntervalo, semiAnchoIntervalo, type Intervalo } from './intervalo.js';

/**
 * Determina la cantidad adecuada de decimales según la incertidumbre expandida,
 * aplicando el criterio metrológico GUM/BIPM:
 * - 2 cifras significativas si el primer dígito significativo de la incertidumbre es 1 o 2.
 * - 1 cifra significativa si el primer dígito significativo está entre 3 y 9.
 * @param incertidumbre Semi-ancho o incertidumbre expandida (valor absoluto).
 * @param maximoDecimales Límite superior de decimales para legibilidad en pantalla.
 * @returns Cantidad de decimales entera en el rango `[0, maximoDecimales]`.
 */
export function calcularDecimalesSegunIncertidumbre(
  incertidumbre: number,
  maximoDecimales = 4,
): number {
  const u = Math.abs(incertidumbre);
  if (!Number.isFinite(u) || u === 0) {
    return Math.min(2, maximoDecimales);
  }
  const exponente = Math.floor(Math.log10(u));
  const mantisa = u / 10 ** exponente;
  const cifrasSignificativas = mantisa < 2.95 ? 2 : 1;
  const decimales = Math.max(0, cifrasSignificativas - 1 - exponente);
  return Math.min(decimales, maximoDecimales);
}

/**
 * Formatea un número en convención argentina (`es-AR`, coma decimal) con decimales fijos.
 * @param valor Número finito a formatear.
 * @param decimales Cantidad de cifras decimales fijas.
 * @returns Cadena localizada en `es-AR`.
 */
export function formatearNumeroAr(valor: number, decimales = 2): string {
  if (!Number.isFinite(valor)) {
    return '—';
  }
  const digitos = Math.max(0, Math.min(6, Math.floor(decimales)));
  const normalizado = Math.abs(valor) < 10 ** -(digitos + 2) ? 0 : valor;
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: digitos,
    maximumFractionDigits: digitos,
  }).format(normalizado);
}

/**
 * Formatea un intervalo como `[mín; máx] unidad` ajustando decimales según su semi-ancho.
 * Si el intervalo es puntual (`min === max`), utiliza `decimalesPuntual`.
 * @param intervalo Intervalo cerrado a mostrar.
 * @param unidad Sufijo de unidad física (por ejemplo `'Ω'`, `'V'`, `'%'`, `'m'`).
 * @param decimalesPuntual Decimales usados cuando el semi-ancho es cero.
 * @returns Representación localizada legible en obra.
 */
export function formatearRangoIntervaloAr(
  intervalo: Intervalo,
  unidad: string,
  decimalesPuntual = 2,
): string {
  const semi = semiAnchoIntervalo(intervalo);
  const sufijo = unidad ? ` ${unidad}` : '';
  if (semi === 0) {
    return `${formatearNumeroAr(intervalo.min, decimalesPuntual)}${sufijo}`;
  }
  const decimales = calcularDecimalesSegunIncertidumbre(semi);
  return `[${formatearNumeroAr(intervalo.min, decimales)}; ${formatearNumeroAr(intervalo.max, decimales)}]${sufijo}`;
}

/**
 * Formatea un intervalo en notación `centro ± incertidumbre unidad` con cifras coherentes.
 * @param intervalo Intervalo cerrado.
 * @param unidad Unidad física.
 * @param decimalesPuntual Decimales si el semi-ancho es cero.
 * @returns Cadena formateada en `es-AR`.
 */
export function formatearCentroMasMenosAr(
  intervalo: Intervalo,
  unidad: string,
  decimalesPuntual = 2,
): string {
  const centro = centroIntervalo(intervalo);
  const semi = semiAnchoIntervalo(intervalo);
  const sufijo = unidad ? ` ${unidad}` : '';
  if (semi === 0) {
    return `${formatearNumeroAr(centro, decimalesPuntual)}${sufijo}`;
  }
  const decimales = calcularDecimalesSegunIncertidumbre(semi);
  return `${formatearNumeroAr(centro, decimales)} ± ${formatearNumeroAr(semi, decimales)}${sufijo}`;
}

/**
 * Parsea texto numérico ingresado por el usuario aceptando coma decimal (`es-AR`) o punto.
 * Tolera espacios en blanco y devuelve `null` si el texto no es un número finito válido.
 * @param texto Cadena ingresada.
 * @returns Número parseado o `null`.
 */
export function parsearNumeroAr(texto: string): number | null {
  const limpio = texto.trim().replace(/\s+/g, '');
  if (limpio === '' || limpio === ',' || limpio === '.' || limpio === '-') {
    return null;
  }
  // Si contiene tanto punto como coma, asume punto como separador de miles y coma como decimal
  const normalizado =
    limpio.includes(',') && limpio.includes('.')
      ? limpio.replace(/\./g, '').replace(',', '.')
      : limpio.replace(',', '.');

  if (!/^-?\d+(\.\d+)?$/.test(normalizado)) {
    return null;
  }
  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : null;
}
