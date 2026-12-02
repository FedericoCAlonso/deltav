import { css } from 'lit';

/**
 * Primitivas Material 3 compartidas por todos los Shadow Roots:
 * asegura `box-sizing: border-box`, jerarquía de botones (Filled, Tonal, Outlined, Text),
 * botones segmentados conectados M3, tarjetas elevadas/tonales, campos y tipografía tabular.
 */
export const RESET_SHADOW_CSS = css`
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }

  button,
  input,
  select {
    font-family: var(--md-sys-typescale-font);
  }

  :focus-visible {
    outline: 3px solid var(--md-sys-color-primary);
    outline-offset: 2px;
  }

  /* Tipografía M3 utilitaria */
  .m3-title-large {
    margin: 0;
    font-size: var(--md-sys-typescale-title-large-size);
    font-weight: 600;
    letter-spacing: -0.01em;
    line-height: 1.25;
  }

  .m3-title-medium {
    margin: 0;
    font-size: var(--md-sys-typescale-title-medium-size);
    font-weight: 600;
    line-height: 1.35;
  }

  .m3-title-small {
    margin: 0;
    font-size: var(--md-sys-typescale-title-small-size);
    font-weight: 600;
    letter-spacing: 0.01em;
    color: var(--md-sys-color-on-surface-variant);
  }

  .m3-body {
    margin: 0;
    font-size: var(--md-sys-typescale-body-medium-size);
    line-height: 1.45;
    color: var(--md-sys-color-on-surface-variant);
  }

  /* Guía de una sola línea en lenguaje llano explicando qué hace el modo activo */
  .guia-modo {
    margin: 0;
    padding: 8px 12px;
    border-radius: var(--md-sys-shape-small);
    background: var(--md-sys-color-surface-container);
    color: var(--md-sys-color-on-surface-variant);
    font-size: var(--md-sys-typescale-body-small-size);
    line-height: 1.4;
  }

  .m3-num {
    font-variant-numeric: tabular-nums;
    font-feature-settings: 'tnum' 1;
  }

  /* Tipografía de fórmulas y subíndices/superíndices electrotécnicos sin deformar el interlineado */
  sub,
  sup {
    font-size: 0.72em;
    line-height: 0;
    position: relative;
    vertical-align: baseline;
    font-weight: 600;
  }

  sub {
    bottom: -0.24em;
  }

  sup {
    top: -0.44em;
  }

  .simb-elec {
    white-space: nowrap;
  }

  /* Superficies / Tarjetas Material 3 */
  .m3-card {
    padding: 16px;
    border-radius: var(--md-sys-shape-large);
    background: var(--md-sys-color-surface-container-low);
    color: var(--md-sys-color-on-surface);
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .m3-card-elevated {
    padding: 16px;
    border-radius: var(--md-sys-shape-large);
    background: var(--md-sys-color-surface-container-lowest);
    color: var(--md-sys-color-on-surface);
    box-shadow: var(--md-sys-elevation-1);
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .m3-card-outlined {
    padding: 16px;
    border-radius: var(--md-sys-shape-large);
    background: var(--md-sys-color-surface);
    color: var(--md-sys-color-on-surface);
    border: 1px solid var(--md-sys-color-outline-variant);
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  /* Botones Material 3 (forma pill, state layers, objetivos táctiles 48/56 dp) */
  .m3-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: var(--ieba-touch-min);
    padding: 0 20px;
    border-radius: var(--md-sys-shape-full);
    border: none;
    font-size: var(--md-sys-typescale-label-large-size);
    font-weight: 600;
    letter-spacing: 0.01em;
    cursor: pointer;
    touch-action: manipulation;
    transition:
      background-color var(--md-sys-motion-fast) var(--md-sys-motion-standard),
      box-shadow var(--md-sys-motion-fast) var(--md-sys-motion-standard),
      transform 90ms var(--md-sys-motion-standard);
  }

  .m3-btn:active:not(:disabled) {
    transform: scale(0.98);
  }

  .m3-btn:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }

  .m3-btn-lg {
    min-height: var(--ieba-touch-primary);
    padding: 0 24px;
    font-size: 0.96rem;
  }

  .m3-btn-filled {
    background: var(--md-sys-color-primary);
    color: var(--md-sys-color-on-primary);
    box-shadow: var(--md-sys-elevation-1);
  }

  .m3-btn-filled:hover:not(:disabled) {
    box-shadow: var(--md-sys-elevation-2);
    filter: brightness(1.06);
  }

  .m3-btn-tonal {
    background: var(--md-sys-color-secondary-container);
    color: var(--md-sys-color-on-secondary-container);
  }

  .m3-btn-tonal:hover:not(:disabled) {
    filter: brightness(0.96);
  }

  .m3-btn-outlined {
    background: transparent;
    color: var(--md-sys-color-primary);
    border: 1px solid var(--md-sys-color-outline);
  }

  .m3-btn-outlined:hover:not(:disabled) {
    background: var(--md-sys-color-surface-container-high);
  }

  .m3-btn-text {
    background: transparent;
    color: var(--md-sys-color-primary);
    padding: 0 12px;
  }

  .m3-btn-text:hover:not(:disabled) {
    background: var(--md-sys-color-surface-container-high);
  }

  .m3-icon-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--ieba-touch-min);
    height: var(--ieba-touch-min);
    border-radius: var(--md-sys-shape-full);
    border: none;
    background: transparent;
    color: var(--md-sys-color-on-surface-variant);
    cursor: pointer;
    touch-action: manipulation;
    transition: background-color var(--md-sys-motion-fast) var(--md-sys-motion-standard);
  }

  .m3-icon-btn:hover {
    background: var(--md-sys-color-surface-container-highest);
  }

  .m3-icon-btn.activo {
    background: var(--md-sys-color-primary-container);
    color: var(--md-sys-color-on-primary-container);
  }

  /* Segmented Button auténtico de Material 3 (grupo pill conectado con divisores) */
  .m3-segmented {
    display: flex;
    width: 100%;
    border-radius: var(--md-sys-shape-full);
    border: 1px solid var(--md-sys-color-outline);
    overflow: hidden;
    background: var(--md-sys-color-surface);
  }

  .m3-segmented > button {
    flex: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: var(--ieba-touch-min);
    padding: 0 12px;
    border: none;
    border-right: 1px solid var(--md-sys-color-outline);
    background: transparent;
    color: var(--md-sys-color-on-surface);
    font-size: var(--md-sys-typescale-label-large-size);
    font-weight: 600;
    cursor: pointer;
    touch-action: manipulation;
    transition: background-color var(--md-sys-motion-fast) var(--md-sys-motion-standard);
  }

  .m3-segmented > button:last-child {
    border-right: none;
  }

  .m3-segmented > button[aria-pressed='true'],
  .m3-segmented > button.activo {
    background: var(--md-sys-color-secondary-container);
    color: var(--md-sys-color-on-secondary-container);
  }

  /* Campo numérico táctil estilo Material 3 Filled Text Field */
  .m3-field-btn {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    gap: 2px;
    width: 100%;
    min-height: var(--ieba-touch-primary);
    padding: 8px 14px;
    border: none;
    border-bottom: 2px solid var(--md-sys-color-outline-variant);
    border-radius: var(--md-sys-shape-small) var(--md-sys-shape-small) 0 0;
    background: var(--md-sys-color-surface-container-highest);
    color: var(--md-sys-color-on-surface);
    text-align: left;
    cursor: pointer;
    touch-action: manipulation;
    transition:
      border-color var(--md-sys-motion-fast) var(--md-sys-motion-standard),
      background-color var(--md-sys-motion-fast) var(--md-sys-motion-standard);
  }

  .m3-field-btn:hover,
  .m3-field-btn:focus-visible {
    border-bottom-color: var(--md-sys-color-primary);
  }

  .m3-field-btn small {
    font-size: var(--md-sys-typescale-label-medium-size);
    font-weight: 500;
    color: var(--md-sys-color-on-surface-variant);
  }

  .m3-field-btn span {
    font-size: 1.05rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  /* Inputs y selects estilo M3 Outlined */
  .m3-field-group {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .m3-field-label {
    font-size: var(--md-sys-typescale-label-medium-size);
    font-weight: 600;
    color: var(--md-sys-color-on-surface-variant);
    padding-left: 4px;
  }

  .m3-input,
  .m3-select {
    width: 100%;
    min-height: 52px;
    padding: 10px 14px;
    border-radius: var(--md-sys-shape-small);
    border: 1px solid var(--md-sys-color-outline);
    background: var(--md-sys-color-surface);
    color: var(--md-sys-color-on-surface);
    font-size: 0.96rem;
    transition: border-color var(--md-sys-motion-fast) var(--md-sys-motion-standard);
  }

  .m3-input:focus,
  .m3-select:focus {
    outline: none;
    border-color: var(--md-sys-color-primary);
    box-shadow: inset 0 0 0 1px var(--md-sys-color-primary);
  }

  /* Avisos tonales M3 */
  .m3-banner {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 12px 14px;
    border-radius: var(--md-sys-shape-medium);
    font-size: var(--md-sys-typescale-body-medium-size);
    line-height: 1.4;
  }

  .m3-banner.warn {
    background: var(--md-sys-color-warn-container);
    color: var(--md-sys-color-on-warn-container);
  }

  .m3-banner.error {
    background: var(--md-sys-color-error-container);
    color: var(--md-sys-color-on-error-container);
  }

  .m3-banner.ok {
    background: var(--md-sys-color-ok-container);
    color: var(--md-sys-color-on-ok-container);
  }

  .m3-banner.info {
    background: var(--md-sys-color-surface-container-high);
    color: var(--md-sys-color-on-surface-variant);
  }

  .m3-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 4px 10px;
    border-radius: var(--md-sys-shape-full);
    font-size: var(--md-sys-typescale-label-medium-size);
    font-weight: 700;
  }

  .m3-badge.ok {
    background: var(--md-sys-color-ok-container);
    color: var(--md-sys-color-on-ok-container);
  }

  .m3-badge.warn {
    background: var(--md-sys-color-warn-container);
    color: var(--md-sys-color-on-warn-container);
  }

  .m3-badge.error {
    background: var(--md-sys-color-error-container);
    color: var(--md-sys-color-on-error-container);
  }

  .m3-badge.tonal {
    background: var(--md-sys-color-secondary-container);
    color: var(--md-sys-color-on-secondary-container);
  }

  .m3-icono {
    width: 22px;
    height: 22px;
    flex-shrink: 0;
    fill: currentColor;
  }

  .m3-icono-sm {
    width: 18px;
    height: 18px;
    flex-shrink: 0;
    fill: currentColor;
  }
`;
