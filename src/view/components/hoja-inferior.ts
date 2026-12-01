import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Hoja inferior Material 3 (Bottom Sheet) accesible para mostrar detalles,
 * panel de transparencia, historial de calibraciones o selector de sesiones.
 */
export class IebaHojaInferior extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    abierta: { type: Boolean },
    titulo: { type: String },
  };

  /** Estilos de hoja inferior anclada al borde inferior con desplazamiento interno seguro. */
  static override styles = [
    RESET_SHADOW_CSS,
    css`
      :host {
        display: block;
      }

      .fondo {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.48);
        display: flex;
        align-items: flex-end;
        justify-content: center;
        z-index: 1100;
      }

      .hoja {
        width: 100%;
        max-width: 640px;
        max-height: 84dvh;
        display: flex;
        flex-direction: column;
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
        border-radius: var(--md-sys-shape-extra-large) var(--md-sys-shape-extra-large) 0 0;
        border-top: 2px solid var(--md-sys-color-outline-variant);
        padding-bottom: env(safe-area-inset-bottom, 0px);
      }

      .barra-agarre {
        width: 40px;
        height: 4px;
        border-radius: 2px;
        background: var(--md-sys-color-outline);
        margin: 10px auto 4px;
      }

      .cabecera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 8px 16px 12px;
        border-bottom: 1px solid var(--md-sys-color-outline-variant);
      }

      h2 {
        margin: 0;
        font-size: 1.1rem;
        font-weight: 700;
      }

      .btn-cerrar {
        min-height: var(--ieba-touch-min);
        min-width: var(--ieba-touch-min);
        padding: 0 14px;
        border-radius: var(--md-sys-shape-full);
        border: 1px solid var(--md-sys-color-outline);
        background: var(--md-sys-color-surface-container-high);
        color: var(--md-sys-color-on-surface);
        font-weight: 700;
        cursor: pointer;
      }

      .contenido {
        padding: 16px;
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

  /** Cierra al tocar el fondo oscuro fuera de la hoja. */
  private manejarClickFondo(evento: MouseEvent): void {
    if (evento.target === evento.currentTarget) {
      this.cerrar();
    }
  }

  /** Renderiza la hoja inferior con slot para contenido declarativo. */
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
                      <h2>${this.titulo}</h2>
                      <button type="button" class="btn-cerrar" @click=${this.cerrar}>Cerrar</button>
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
