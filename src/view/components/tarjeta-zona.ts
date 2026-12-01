import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import type { EntradaTransparencia } from '../../model/core/tipos.js';
import type { ResultadoInterpretacion } from '../../model/modulos/lazo-caida/interpretacion.js';

/**
 * Tarjeta de interpretación honesta en tres zonas («Compatible con lo esperado»,
 * «No concluyente» y «Claramente fuera»), acompañada de hipótesis, próxima medición
 * y acceso directo al panel de transparencia.
 */
export class IebaTarjetaZona extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    interpretacion: { attribute: false },
  };

  /** Estilos M3 con diferenciación por color + borde + ícono + etiqueta textual (WCAG 2.2 AA). */
  static override styles = css`
    :host {
      display: block;
    }

    .tarjeta {
      padding: 14px;
      border-radius: var(--md-sys-shape-large);
      border: 2px solid var(--md-sys-color-outline-variant);
      background: var(--md-sys-color-surface-container-low);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .tarjeta.compatible {
      border-color: var(--md-sys-color-ok);
      background: var(--md-sys-color-ok-container);
      color: var(--md-sys-color-on-ok-container);
    }

    .tarjeta.no_concluyente {
      border-color: var(--md-sys-color-warn);
      background: var(--md-sys-color-warn-container);
      color: var(--md-sys-color-on-warn-container);
    }

    .tarjeta.claramente_fuera {
      border-color: var(--md-sys-color-error);
      background: var(--md-sys-color-error-container);
      color: var(--md-sys-color-on-error-container);
    }

    .encabezado {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-wrap: wrap;
    }

    .zona-badge {
      font-weight: 800;
      font-size: 0.95rem;
    }

    p {
      margin: 0;
      font-size: 0.92rem;
      line-height: 1.4;
    }

    .hipotesis {
      padding: 10px;
      border-radius: var(--md-sys-shape-medium);
      background: var(--md-sys-color-surface);
      color: var(--md-sys-color-on-surface);
      border: 1px solid var(--md-sys-color-outline-variant);
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .siguiente {
      font-size: 0.88rem;
      font-weight: 600;
      color: var(--md-sys-color-primary);
    }

    .btn-transparencia {
      align-self: flex-start;
      min-height: var(--ieba-touch-min);
      padding: 0 14px;
      border-radius: var(--md-sys-shape-full);
      border: 1px solid currentColor;
      background: transparent;
      color: inherit;
      font-weight: 700;
      cursor: pointer;
    }
  `;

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

  /** Renderiza la tarjeta de zona honesta. */
  override render(): TemplateResult {
    const interp = this.interpretacion;
    if (!interp) {
      return html`<div class="vacio"></div>`;
    }
    const simbolo =
      interp.zona === 'compatible' ? '●' : interp.zona === 'no_concluyente' ? '◐' : '▲';

    return html`
      <article class=${`tarjeta ${interp.zona}`}>
        <div class="encabezado">
          <span class="zona-badge">${simbolo} ${interp.etiquetaZona}</span>
        </div>
        <p>${interp.resumen}</p>
        ${
          interp.sugerenciaMejora
            ? html`<p><strong>Cómo mejorar la precisión:</strong> ${interp.sugerenciaMejora}</p>`
            : null
        }
        ${interp.hipotesis.map(
          (h) => html`
            <div class="hipotesis">
              <strong>${h.titulo}</strong>
              <p>${h.explicacion}</p>
              <p class="siguiente">Siguiente medición: ${h.siguienteMedicion}</p>
            </div>
          `,
        )}
        <button type="button" class="btn-transparencia" @click=${this.abrirTransparencia}>
          Ver fórmula y supuestos
        </button>
      </article>
    `;
  }
}

if (!customElements.get('ieba-tarjeta-zona')) {
  customElements.define('ieba-tarjeta-zona', IebaTarjetaZona);
}
