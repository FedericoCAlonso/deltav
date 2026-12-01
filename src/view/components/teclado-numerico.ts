import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { parsearNumeroAr } from '../../model/core/formato.js';
import type { ManoDominante } from '../../model/repositorios/interfaces.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';
import { iconoBackspace, iconoCheck } from './iconos.js';

/**
 * Teclado numérico Material 3 anclado en el tercio inferior para operar con una sola mano en obra.
 * Cumple objetivos táctiles de 56 dp en acciones primarias y >= 48 dp con 8 dp de separación.
 */
export class IebaTecladoNumerico extends LitElement {
  /** Declaración de propiedades reactivas de Lit. */
  static override properties: PropertyDeclarations = {
    abierto: { type: Boolean },
    etiqueta: { type: String },
    unidad: { type: String },
    valorInicial: { type: String },
    mano: { type: String },
    permitirNegativo: { type: Boolean },
    textoActual: { state: true },
    errorMensaje: { state: true },
  };

  /** Estilos Material 3 con elevación de hoja modal, teclas tonales y tipografía tabular. */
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
        z-index: 1200;
      }

      .panel {
        width: 100%;
        max-width: 440px;
        background: var(--md-sys-color-surface-container-low);
        color: var(--md-sys-color-on-surface);
        border-radius: var(--md-sys-shape-extra-large) var(--md-sys-shape-extra-large) 0 0;
        box-shadow: var(--md-sys-elevation-3);
        padding: 10px 16px calc(16px + env(safe-area-inset-bottom, 0px));
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .agarre {
        width: 32px;
        height: 4px;
        border-radius: 2px;
        background: var(--md-sys-color-outline-variant);
        margin: 0 auto;
      }

      .cabecera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .visor {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        padding: 14px 18px;
        border-radius: var(--md-sys-shape-large);
        background: var(--md-sys-color-surface-container-lowest);
        border: 1px solid var(--md-sys-color-outline-variant);
        font-size: 2rem;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: var(--md-sys-color-on-surface);
      }

      .unidad {
        font-size: 1.05rem;
        font-weight: 600;
        color: var(--md-sys-color-on-surface-variant);
        margin-left: 8px;
      }

      .grilla {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: var(--ieba-touch-gap);
      }

      .tecla {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 54px;
        min-width: var(--ieba-touch-min);
        border: none;
        border-radius: var(--md-sys-shape-large);
        background: var(--md-sys-color-surface-container-highest);
        color: var(--md-sys-color-on-surface);
        font-size: 1.35rem;
        font-weight: 600;
        cursor: pointer;
        touch-action: manipulation;
        transition:
          background-color var(--md-sys-motion-fast) var(--md-sys-motion-standard),
          transform 80ms var(--md-sys-motion-standard);
      }

      .tecla:active {
        transform: scale(0.96);
        background: var(--md-sys-color-primary-container);
        color: var(--md-sys-color-on-primary-container);
      }

      .tecla-tonal {
        background: var(--md-sys-color-secondary-container);
        color: var(--md-sys-color-on-secondary-container);
      }

      .acciones {
        display: flex;
        gap: var(--ieba-touch-gap);
        margin-top: 2px;
      }

      .acciones.zurda {
        flex-direction: row-reverse;
      }

      .btn-cancelar {
        flex: 1;
      }

      .btn-confirmar {
        flex: 2;
      }
    `,
  ];

  /** Controla visibilidad del teclado. */
  declare abierto: boolean;
  /** Etiqueta del campo que se está editando. */
  declare etiqueta: string;
  /** Unidad física del campo. */
  declare unidad: string;
  /** Texto inicial cargado al abrir el teclado. */
  declare valorInicial: string;
  /** Mano predominante para espejar los botones inferiores. */
  declare mano: ManoDominante;
  /** Habilita el signo menos (por ejemplo para temperatura). */
  declare permitirNegativo: boolean;
  /** Texto en edición dentro del visor. */
  declare textoActual: string;
  /** Mensaje de validación si el usuario confirma un texto inválido. */
  declare errorMensaje: string;

  /** Inicializa propiedades por defecto. */
  constructor() {
    super();
    this.abierto = false;
    this.etiqueta = 'Valor';
    this.unidad = '';
    this.valorInicial = '';
    this.mano = 'derecha';
    this.permitirNegativo = false;
    this.textoActual = '';
    this.errorMensaje = '';
  }

  /** Sincroniza el visor cada vez que se abre el teclado con un valor nuevo. */
  protected override willUpdate(cambiadas: Map<string, unknown>): void {
    if (cambiadas.has('abierto') && this.abierto) {
      this.textoActual = this.valorInicial;
      this.errorMensaje = '';
    }
  }

  /** Agrega un dígito o coma decimal al visor. */
  private pulsarTecla(simbolo: string): void {
    this.errorMensaje = '';
    if (simbolo === ',') {
      if (this.textoActual.includes(',')) return;
      this.textoActual =
        this.textoActual === '' || this.textoActual === '-'
          ? `${this.textoActual}0,`
          : `${this.textoActual},`;
      return;
    }
    if (simbolo === '-') {
      if (!this.permitirNegativo) return;
      this.textoActual = this.textoActual.startsWith('-')
        ? this.textoActual.slice(1)
        : `-${this.textoActual}`;
      return;
    }
    if (this.textoActual === '0') {
      this.textoActual = simbolo;
      return;
    }
    this.textoActual = `${this.textoActual}${simbolo}`;
  }

  /** Borra el último carácter ingresado. */
  private borrarUno(): void {
    this.errorMensaje = '';
    this.textoActual = this.textoActual.slice(0, -1);
  }

  /** Limpia completamente el visor. */
  private limpiar(): void {
    this.errorMensaje = '';
    this.textoActual = '';
  }

  /** Emite el evento `confirmar` con el número parseado o avisa si es inválido. */
  private confirmar(): void {
    const numero = parsearNumeroAr(this.textoActual);
    if (numero === null) {
      this.errorMensaje = 'Ingresá un número válido antes de confirmar.';
      return;
    }
    this.dispatchEvent(
      new CustomEvent<{ valor: number }>('confirmar', {
        detail: { valor: numero },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Emite el evento `cerrar` para cancelar la edición. */
  private cerrar(): void {
    this.dispatchEvent(new CustomEvent('cerrar', { bubbles: true, composed: true }));
  }

  /** Maneja atajos de teclado físico para accesibilidad y pruebas. */
  private manejarTecladoFisico(evento: KeyboardEvent): void {
    if (evento.key >= '0' && evento.key <= '9') {
      evento.preventDefault();
      this.pulsarTecla(evento.key);
    } else if (evento.key === ',' || evento.key === '.') {
      evento.preventDefault();
      this.pulsarTecla(',');
    } else if (evento.key === '-' && this.permitirNegativo) {
      evento.preventDefault();
      this.pulsarTecla('-');
    } else if (evento.key === 'Backspace') {
      evento.preventDefault();
      this.borrarUno();
    } else if (evento.key === 'Enter') {
      evento.preventDefault();
      this.confirmar();
    } else if (evento.key === 'Escape') {
      evento.preventDefault();
      this.cerrar();
    }
  }

  /** Renderiza el teclado numérico M3 anclado abajo. */
  override render(): TemplateResult {
    return html`
      <div class="raiz-teclado">
        ${
          this.abierto
            ? html`
                <div
                  class="fondo"
                  role="dialog"
                  aria-modal="true"
                  aria-label=${`Teclado numérico para ${this.etiqueta}`}
                  @keydown=${this.manejarTecladoFisico}
                >
                  <div class="panel">
                    <div class="agarre" aria-hidden="true"></div>
                    <div class="cabecera">
                      <h2 class="m3-title-medium">${this.etiqueta}</h2>
                      <button
                        type="button"
                        class="m3-btn m3-btn-text"
                        @click=${this.limpiar}
                        aria-label="Limpiar valor"
                      >
                        Limpiar
                      </button>
                    </div>

                    <div class="visor m3-num" aria-live="polite">
                      <span>${this.textoActual || '0'}</span>
                      <span class="unidad">${this.unidad}</span>
                    </div>

                    ${
                      this.errorMensaje
                        ? html`<div class="m3-banner error" role="alert">${this.errorMensaje}</div>`
                        : null
                    }

                    <div class="grilla">
                      ${['7', '8', '9', '4', '5', '6', '1', '2', '3'].map(
                        (digito) => html`
                          <button
                            type="button"
                            class="tecla"
                            @click=${() => this.pulsarTecla(digito)}
                          >
                            ${digito}
                          </button>
                        `,
                      )}
                      <button
                        type="button"
                        class="tecla"
                        @click=${() => this.pulsarTecla(',')}
                        aria-label="Coma decimal"
                      >
                        ,
                      </button>
                      <button type="button" class="tecla" @click=${() => this.pulsarTecla('0')}>
                        0
                      </button>
                      <button
                        type="button"
                        class="tecla tecla-tonal"
                        @click=${this.borrarUno}
                        aria-label="Borrar último dígito"
                      >
                        ${iconoBackspace()}
                      </button>
                    </div>

                    ${
                      this.permitirNegativo
                        ? html`
                            <button
                              type="button"
                              class="m3-btn m3-btn-tonal"
                              @click=${() => this.pulsarTecla('-')}
                            >
                              Cambiar signo (±)
                            </button>
                          `
                        : null
                    }

                    <div class=${`acciones ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
                      <button
                        type="button"
                        class="m3-btn m3-btn-lg m3-btn-tonal btn-cancelar"
                        @click=${this.cerrar}
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        class="m3-btn m3-btn-lg m3-btn-filled btn-confirmar"
                        @click=${this.confirmar}
                      >
                        ${iconoCheck()} Confirmar
                      </button>
                    </div>
                  </div>
                </div>
              `
            : null
        }
      </div>
    `;
  }
}

if (!customElements.get('ieba-teclado-numerico')) {
  customElements.define('ieba-teclado-numerico', IebaTecladoNumerico);
}
