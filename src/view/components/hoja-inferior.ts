import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';
import { iconoCerrar } from './iconos.js';

/**
 * Hoja inferior modal Material 3 (Modal Bottom Sheet) accesible para detalles,
 * panel de transparencia, historial de calibraciones o sesiones guardadas.
 */
export class IebaHojaInferior extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    abierta: { type: Boolean },
    titulo: { type: String },
  };

  /** Estilos Material 3 con esquinas de 28 dp, elevación nivel 3 y agarre centrado. */
  static override styles = [
    RESET_SHADOW_CSS,
    css`
      :host {
        display: block;
      }

      .fondo {
        position: fixed;
        inset: 0;
        background: var(--md-sys-color-scrim);
        display: flex;
        align-items: flex-end;
        justify-content: center;
        z-index: 1100;
      }

      .hoja {
        width: 100%;
        max-width: 600px;
        max-height: 85dvh;
        display: flex;
        flex-direction: column;
        background: var(--md-sys-color-surface-container-low);
        color: var(--md-sys-color-on-surface);
        border-radius: var(--md-sys-shape-extra-large) var(--md-sys-shape-extra-large) 0 0;
        box-shadow: var(--md-sys-elevation-3);
        padding-bottom: env(safe-area-inset-bottom, 0px);
      }

      .barra-agarre {
        width: 32px;
        height: 4px;
        border-radius: 2px;
        background: var(--md-sys-color-outline-variant);
        margin: 12px auto 4px;
      }

      .cabecera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 4px 12px 12px 20px;
        border-bottom: 1px solid var(--md-sys-color-outline-variant);
      }

      .contenido {
        padding: 16px 20px 24px;
        overflow-y: auto;
      }
    `,
  ];

  /** Controla si la hoja está visible. */
  declare abierta: boolean;
  /** Título accesible de la hoja. */
  declare titulo: string;

  /** Inicializa valores por defecto. */
  constructor() {
    super();
    this.abierta = false;
    this.titulo = 'Detalle';
  }

  /** Emite el evento `cerrar` hacia el padre. */
  private cerrar(): void {
    this.dispatchEvent(new CustomEvent('cerrar', { bubbles: true, composed: true }));
  }

  /** Cierra la hoja si se presiona Escape. */
  private manejarTecla(evento: KeyboardEvent): void {
    if (evento.key === 'Escape') {
      evento.preventDefault();
      this.cerrar();
    }
  }

  /** Cierra al tocar el scrim fuera de la hoja. */
  private manejarClickFondo(evento: MouseEvent): void {
    if (evento.target === evento.currentTarget) {
      this.cerrar();
    }
  }

  /** Renderiza la hoja inferior modal Material 3. */
  override render(): TemplateResult {
    return html`
      <div class="raiz-hoja">
        ${
          this.abierta
            ? html`
                <div class="fondo" @click=${this.manejarClickFondo} @keydown=${this.manejarTecla}>
                  <section class="hoja" role="dialog" aria-modal="true" aria-label=${this.titulo}>
                    <div class="barra-agarre" aria-hidden="true"></div>
                    <div class="cabecera">
                      <h2 class="m3-title-medium">${this.titulo}</h2>
                      <button
                        type="button"
                        class="m3-icon-btn"
                        aria-label="Cerrar"
                        @click=${this.cerrar}
                      >
                        ${iconoCerrar()}
                      </button>
                    </div>
                    <div class="contenido">
                      <slot></slot>
                    </div>
                  </section>
                </div>
              `
            : null
        }
      </div>
    `;
  }
}

if (!customElements.get('ieba-hoja-inferior')) {
  customElements.define('ieba-hoja-inferior', IebaHojaInferior);
}
