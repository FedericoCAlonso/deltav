import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { formatearNumeroAr } from '../../model/core/formato.js';
import { SECCIONES_NORMALIZADAS_MM2 } from '../../model/modulos/lazo-caida/tablas.js';

/**
 * Selector de chips discretos Material 3 para secciones normalizadas (mm²),
 * con botones de >= 48 dp, separación de 8 dp y opción de valor personalizado vía teclado.
 */
export class IebaChipsSeccion extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    etiqueta: { type: String },
    valorActual: { type: Number },
    secciones: { attribute: false },
  };

  /** Estilos de chips accesibles con estado seleccionado claro. */
  static override styles = css`
    :host {
      display: block;
    }

    .grupo {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .cabecera {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.9rem;
      font-weight: 700;
    }

    .fila {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ieba-touch-gap);
    }

    button {
      min-height: var(--ieba-touch-min);
      min-width: 60px;
      padding: 0 12px;
      border-radius: var(--md-sys-shape-small);
      border: 1px solid var(--md-sys-color-outline);
      background: var(--md-sys-color-surface);
      color: var(--md-sys-color-on-surface);
      font-weight: 700;
      font-size: 0.95rem;
      cursor: pointer;
      touch-action: manipulation;
    }

    button.activo {
      background: var(--md-sys-color-primary-container);
      color: var(--md-sys-color-on-primary-container);
      border: 2px solid var(--md-sys-color-primary);
    }
  `;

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

  /** Renderiza la etiqueta y los chips táctiles. */
  override render(): TemplateResult {
    const esNormalizada = this.secciones.some((s) => Math.abs(s - this.valorActual) < 1e-6);
    return html`
      <div class="grupo" role="group" aria-label=${this.etiqueta}>
        <div class="cabecera">
          <span>${this.etiqueta}</span>
          <span>${formatearNumeroAr(this.valorActual, 1)} mm²</span>
        </div>
        <div class="fila">
          ${this.secciones
            .slice(0, 7)
            .map(
              (s) => html`
                <button
                  type="button"
                  class=${Math.abs(s - this.valorActual) < 1e-6 ? 'activo' : ''}
                  aria-pressed=${Math.abs(s - this.valorActual) < 1e-6 ? 'true' : 'false'}
                  @click=${() => this.elegir(s)}
                >
                  ${formatearNumeroAr(s, s % 1 === 0 ? 0 : 1)}
                </button>
              `,
            )}
          <button type="button" class=${!esNormalizada ? 'activo' : ''} @click=${this.pedirOtro}>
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
