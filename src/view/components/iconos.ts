import { html, type TemplateResult } from 'lit';

/**
 * Biblioteca local de íconos SVG (24×24, estilo Material Symbols Rounded) sin pedidos de red.
 * Reemplaza todos los emojis por trazos nítidos que heredan `currentColor`.
 */

/** Construye un ícono SVG accesible y decorativo con un path estándar 24×24. */
function crearIcono(pathD: string, clase = 'm3-icono'): TemplateResult {
  return html`<svg class=${clase} viewBox="0 0 24 24" aria-hidden="true">
    <path d=${pathD}></path>
  </svg>`;
}

/** Ícono de rayo / circuito eléctrico. */
export function iconoCircuito(): TemplateResult {
  return crearIcono(
    'M11 21h-1l1-7H7.5c-.58 0-.57-.32-.38-.66.19-.34.05-.08.07-.12C8.48 10.94 10.42 7.54 13 3h1l-1 7h3.5c.49 0 .56.33.47.51l-.07.15C12.96 17.55 11 21 11 21z',
  );
}

/** Ícono de medición / instrumento de lazo (velocímetro / óhmetro). */
export function iconoMedicion(): TemplateResult {
  return crearIcono(
    'M12 4a9 9 0 0 0-9 9c0 2.9 1.38 5.47 3.51 7.12l1.42-1.42A7 7 0 1 1 19 13c0 1.93-.78 3.68-2.05 4.95l1.41 1.41A8.96 8.96 0 0 0 21 13a9 9 0 0 0-9-9zm0 6a3 3 0 0 0-1 5.83V18h2v-2.17A3 3 0 0 0 12 10zm3.89-1.89-3.18 3.18 1.41 1.41 3.18-3.18-1.41-1.41z',
  );
}

/** Ícono de equipamiento / herramientas calibradas. */
export function iconoEquipo(): TemplateResult {
  return crearIcono(
    'M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z',
  );
}

/** Ícono de ajustes / calibración (deslizadores). */
export function iconoAjustes(): TemplateResult {
  return crearIcono(
    'M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z',
  );
}

/** Ícono de tilde (confirmación / selección). */
export function iconoCheck(clase = 'm3-icono-sm'): TemplateResult {
  return crearIcono('M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z', clase);
}

/** Ícono de advertencia triangular. */
export function iconoAdvertencia(clase = 'm3-icono-sm'): TemplateResult {
  return crearIcono('M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z', clase);
}

/** Ícono de error / fuera de rango. */
export function iconoError(clase = 'm3-icono-sm'): TemplateResult {
  return crearIcono(
    'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z',
    clase,
  );
}

/** Ícono de información / transparencia de fórmula. */
export function iconoInfo(clase = 'm3-icono-sm'): TemplateResult {
  return crearIcono(
    'M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z',
    clase,
  );
}

/** Ícono de sol / alto contraste. */
export function iconoSol(clase = 'm3-icono'): TemplateResult {
  return crearIcono(
    'M6.76 4.84l-1.8-1.79-1.41 1.41 1.79 1.79 1.42-1.41zM4 10.5H1v2h3v-2zm9-9.95h-2V3.5h2V.55zm7.45 3.91l-1.41-1.41-1.79 1.79 1.41 1.41 1.79-1.79zm-3.21 13.7l1.79 1.8 1.41-1.41-1.8-1.79-1.4 1.4zM20 10.5v2h3v-2h-3zm-8-5c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm-1 16.95h2V19.5h-2v2.95zm-7.45-3.91l1.41 1.41 1.79-1.8-1.41-1.41-1.79 1.8z',
    clase,
  );
}

/** Ícono de luna / tema oscuro. */
export function iconoLuna(clase = 'm3-icono'): TemplateResult {
  return crearIcono(
    'M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1z',
    clase,
  );
}

/** Ícono de contraste reforzado (sol directo). */
export function iconoAltoContraste(clase = 'm3-icono'): TemplateResult {
  return crearIcono(
    'M12 22c5.52 0 10-4.48 10-10S17.52 2 12 2 2 6.48 2 12s4.48 10 10 10zm1-17.93c3.94.49 7 3.85 7 7.93s-3.05 7.44-7 7.93V4.07z',
    clase,
  );
}

/** Ícono de retroceso / backspace para el teclado numérico. */
export function iconoBackspace(clase = 'm3-icono'): TemplateResult {
  return crearIcono(
    'M22 3H7c-.69 0-1.23.35-1.59.88L0 12l5.41 8.11c.36.53.9.89 1.59.89h15c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-3 12.59L17.59 17 14 13.41 10.41 17 9 15.59 12.59 12 9 8.41 10.41 7 14 10.59 17.59 7 19 8.41 15.41 12 19 15.59z',
    clase,
  );
}

/** Ícono de cerrar (X). */
export function iconoCerrar(clase = 'm3-icono'): TemplateResult {
  return crearIcono(
    'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    clase,
  );
}

/** Ícono de guardar. */
export function iconoGuardar(clase = 'm3-icono-sm'): TemplateResult {
  return crearIcono(
    'M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z',
    clase,
  );
}

/** Ícono de agregar (+). */
export function iconoAgregar(clase = 'm3-icono-sm'): TemplateResult {
  return crearIcono('M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z', clase);
}

/** Ícono de pantalla encendida (Wake Lock). */
export function iconoPantallaActiva(clase = 'm3-icono-sm'): TemplateResult {
  return crearIcono(
    'M17 1.01 7 1c-1.1 0-2 .9-2 2v18c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V3c0-1.1-.9-1.99-2-1.99zM17 19H7V5h10v14zm-4.5-6.5V8h-1v4.5L9 14l.75.75 2.75-1.75 2.75 1.75L16 14l-3.5-1.5z',
    clase,
  );
}

/** Ícono de fuga / aislación (escudo con rayo). */
export function iconoFuga(clase = 'm3-icono'): TemplateResult {
  return crearIcono(
    'M12 2 4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3zm-1 15v-4H8.5l4-7v4H15l-4 7z',
    clase,
  );
}

/** Ícono de informe / cuaderno de obra. */
export function iconoInforme(clase = 'm3-icono'): TemplateResult {
  return crearIcono(
    'M19 3h-4.18C14.4 1.84 13.3 1 12 1s-2.4.84-2.82 2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-7 0c.55 0 1 .45 1 1s-.45 1-1 1-1-.45-1-1 .45-1 1-1zm2 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z',
    clase,
  );
}

/** Ícono de copiar al portapapeles. */
export function iconoCopiar(clase = 'm3-icono-sm'): TemplateResult {
  return crearIcono(
    'M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z',
    clase,
  );
}

/** Ícono de eliminar / tacho de basura. */
export function iconoEliminar(clase = 'm3-icono-sm'): TemplateResult {
  return crearIcono(
    'M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z',
    clase,
  );
}

/** Ícono de tablero eléctrico / protecciones (módulos DIN). */
export function iconoTablero(clase = 'm3-icono'): TemplateResult {
  return crearIcono(
    'M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-8 14H6v-5h5v5zm0-7H6V6h5v4zm7 7h-5v-3h5v3zm0-5h-5V6h5v6z',
    clase,
  );
}

/** Ícono de ayuda (signo de pregunta en círculo). */
export function iconoAyuda(clase = 'm3-icono'): TemplateResult {
  return crearIcono(
    'M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2-2s-2 .9-2 2H8c0-2.21 1.79-4 4-4s4 1.79 4 4c0 .88-.36 1.68-.93 2.25z',
    clase,
  );
}
