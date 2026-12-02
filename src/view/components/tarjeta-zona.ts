import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import type { EntradaTransparencia } from '../../model/core/tipos.js';
import type { ResultadoInterpretacion } from '../../model/modulos/lazo-caida/interpretacion.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';
import { iconoAdvertencia, iconoCheck, iconoError, iconoInfo } from './iconos.js';
import { renderTextoElectrico } from './notacion-electrica.js';

/**
 * Tarjeta Material 3 de interpretación honesta en tres zonas («Compatible con lo esperado»,
 * «No concluyente» y «Claramente fuera»), diferenciada por ícono, etiqueta textual y color tonal.
 */
export class IebaTarjetaZona extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    interpretacion: { attribute: false },
  };

  /** Estilos Material 3 con tarjeta elevada + badge semántico + bloque de hipótesis. */
  static override styles = [
    RESET_SHADOW_CSS,
    css`
      :host {
        display: block;
      }

      .tarjeta {
        padding: 16px;
        border-radius: var(--md-sys-shape-large);
        background: var(--md-sys-color-surface-container-lowest);
        box-shadow: var(--md-sys-elevation-1);
        border-left: 4px solid var(--md-sys-color-outline);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .tarjeta.compatible {
        border-left-color: var(--md-sys-color-ok);
      }

      .tarjeta.no_concluyente {
        border-left-color: var(--md-sys-color-warn);
      }

      .tarjeta.claramente_fuera {
        border-left-color: var(--md-sys-color-error);
      }

      .resumen {
        margin: 0;
        font-size: var(--md-sys-typescale-body-medium-size);
        color: var(--md-sys-color-on-surface);
        line-height: 1.45;
      }

      .hipotesis {
        padding: 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface-container-low);
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .hipotesis strong {
        font-size: var(--md-sys-typescale-title-small-size);
        color: var(--md-sys-color-on-surface);
      }

      .siguiente {
        margin: 4px 0 0;
        font-size: var(--md-sys-typescale-body-medium-size);
        font-weight: 600;
        color: var(--md-sys-color-primary);
      }

      .pie {
        display: flex;
        justify-content: flex-start;
      }
    `,
  ];

  /** Resultado de interpretación en tres zonas provisto por el Model. */
  declare interpretacion: ResultadoInterpretacion | null;

  /** Inicializa sin interpretación. */
  constructor() {
    super();
    this.interpretacion = null;
  }

  /** Emite evento `ver-transparencia` para abrir la hoja inferior con la fórmula. */
  private abrirTransparencia(): void {
    if (!this.interpretacion) return;
    this.dispatchEvent(
      new CustomEvent<{ entradas: readonly EntradaTransparencia[] }>('ver-transparencia', {
        detail: { entradas: [this.interpretacion.transparencia] },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Renderiza la tarjeta de zona honesta en estilo Material 3. */
  override render(): TemplateResult {
    const interp = this.interpretacion;
    if (!interp) {
      return html`<div class="vacio"></div>`;
    }

    const claseBadge =
      interp.zona === 'compatible' ? 'ok' : interp.zona === 'no_concluyente' ? 'warn' : 'error';
    const icono =
      interp.zona === 'compatible'
        ? iconoCheck()
        : interp.zona === 'no_concluyente'
          ? iconoAdvertencia()
          : iconoError();

    return html`
      <article class=${`tarjeta ${interp.zona}`}>
        <div>
          <span class=${`m3-badge ${claseBadge}`}>${icono} ${interp.etiquetaZona}</span>
        </div>
        <p class="resumen">${renderTextoElectrico(interp.resumen)}</p>
        ${
          interp.sugerenciaMejora
            ? html`
                <div class="m3-banner warn">
                  ${iconoAdvertencia()}
                  <span
                    ><strong>Cómo mejorar la precisión:</strong>
                    ${renderTextoElectrico(interp.sugerenciaMejora)}</span
                  >
                </div>
              `
            : null
        }
        ${interp.hipotesis.map(
          (h) => html`
            <div class="hipotesis">
              <strong>${renderTextoElectrico(h.titulo)}</strong>
              <p class="m3-body">${renderTextoElectrico(h.explicacion)}</p>
              <p class="siguiente">
                Siguiente medición: ${renderTextoElectrico(h.siguienteMedicion)}
              </p>
            </div>
          `,
        )}
        <div class="pie">
          <button type="button" class="m3-btn m3-btn-text" @click=${this.abrirTransparencia}>
            ${iconoInfo()} Ver fórmula y supuestos
          </button>
        </div>
      </article>
    `;
  }
}

if (!customElements.get('ieba-tarjeta-zona')) {
  customElements.define('ieba-tarjeta-zona', IebaTarjetaZona);
}
