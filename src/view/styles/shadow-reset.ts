import { css } from 'lit';

/**
 * Reinicio mínimo compartido para Shadow DOM: asegura `box-sizing: border-box` en todos
 * los Web Components evitando desbordes horizontales en pantallas móviles compactas.
 */
export const RESET_SHADOW_CSS = css`
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }
`;
