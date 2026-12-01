import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { formatearNumeroAr } from '../../model/core/formato.js';
import { SECCIONES_NORMALIZADAS_MM2 } from '../../model/modulos/lazo-caida/tablas.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';
import { iconoCheck } from './iconos.js';

/**
 * Filter Chips Material 3 para secciones métricas normalizadas (mm²),
 * con altura táctil >= 48 dp, separación 8 dp, tilde de selección y opción «Otra…».
 */
export class IebaChipsSeccion extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    etiqueta: { type: String },
    valorActual: { type: Number },
    secciones: { attribute: false },
  };

  /** Estilos de Filter Chips auténticos de Material 3. */
  static override styles = [
    RESET_SHADOW_CSS,
    css`
      :host {
        display: block;
      }

      .grupo {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .cabecera {
        display: flex;
        justify-content: space-between;
        align-items: baseline;
      }

      .valor-actual {
        font-size: var(--md-sys-typescale-label-large-size);
        font-weight: 700;
        color: var(--md-sys-color-primary);
      }

      .fila {
        display: flex;
        flex-wrap: wrap;
        gap: var(--ieba-touch-gap);
      }

      .chip {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        min-height: var(--ieba-touch-min);
        min-width: 58px;
        padding: 0 14px;
        border-radius: var(--md-sys-shape-small);
        border: 1px solid var(--md-sys-color-outline-variant);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface-variant);
        font-size: var(--md-sys-typescale-label-large-size);
        font-weight: 600;
        cursor: pointer;
        touch-action: manipulation;
        transition:
          background-color var(--md-sys-motion-fast) var(--md-sys-motion-standard),
          border-color var(--md-sys-motion-fast) var(--md-sys-motion-standard);
      }

      .chip:hover {
        background: var(--md-sys-color-surface-container-high);
      }

      .chip.activo {
        background: var(--md-sys-color-secondary-container);
        color: var(--md-sys-color-on-secondary-container);
        border-color: transparent;
      }
    `,
  ];

  /** Etiqueta visible del conductor (Fase, Neutro o Tierra PE). */
  declare etiqueta: string;
  /** Sección seleccionada actualmente en mm². */
  declare valorActual: number;
  /** Catálogo de secciones a mostrar como chips. */
  declare secciones: readonly number[];

  /** Inicializa propiedades por defecto. */
  constructor() {
    super();
    this.etiqueta = 'Sección';
    this.valorActual = 2.5;
    this.secciones = SECCIONES_NORMALIZADAS_MM2;
  }

  /** Emite `seleccionar` al pulsar un chip normalizado. */
  private elegir(mm2: number): void {
    this.dispatchEvent(
      new CustomEvent<{ valor: number }>('seleccionar', {
        detail: { valor: mm2 },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Emite `personalizar` para abrir el teclado numérico en un valor no estándar. */
  private pedirOtro(): void {
    this.dispatchEvent(new CustomEvent('personalizar', { bubbles: true, composed: true }));
  }

  /** Renderiza la etiqueta y los Filter Chips Material 3. */
  override render(): TemplateResult {
    const esNormalizada = this.secciones.some((s) => Math.abs(s - this.valorActual) < 1e-6);
    return html`
      <div class="grupo" role="group" aria-label=${this.etiqueta}>
        <div class="cabecera">
          <span class="m3-title-small">${this.etiqueta}</span>
          <span class="valor-actual m3-num">${formatearNumeroAr(this.valorActual, 1)} mm²</span>
        </div>
        <div class="fila">
          ${this.secciones.slice(0, 7).map((s) => {
            const activo = Math.abs(s - this.valorActual) < 1e-6;
            return html`
              <button
                type="button"
                class=${`chip m3-num ${activo ? 'activo' : ''}`}
                aria-pressed=${activo ? 'true' : 'false'}
                @click=${() => this.elegir(s)}
              >
                ${activo ? iconoCheck() : null}
                <span>${formatearNumeroAr(s, s % 1 === 0 ? 0 : 1)}</span>
              </button>
            `;
          })}
          <button
            type="button"
            class=${`chip ${!esNormalizada ? 'activo' : ''}`}
            @click=${this.pedirOtro}
          >
            Otra…
          </button>
        </div>
      </div>
    `;
  }
}

if (!customElements.get('ieba-chips-seccion')) {
  customElements.define('ieba-chips-seccion', IebaChipsSeccion);
}
