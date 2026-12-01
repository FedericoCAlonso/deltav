import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { parsearNumeroAr } from '../../model/core/formato.js';
import type { ManoDominante } from '../../model/repositorios/interfaces.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Teclado numérico propio, grande y anclado en el tercio inferior para operar con una sola mano
 * en obra. Cumple objetivos táctiles de 56 dp en acciones primarias y >= 48 dp con 8 dp de separación.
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

  /** Estilos Material 3 optimizados para pulgar y alto contraste. */
  static override styles = [
    RESET_SHADOW_CSS,
    css`
      :host {
        display: block;
      }

      .fondo {
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.45);
        display: flex;
        align-items: flex-end;
        justify-content: center;
        z-index: 1200;
      }

      .panel {
        width: 100%;
        max-width: 480px;
        background: var(--md-sys-color-surface-container-low);
        color: var(--md-sys-color-on-surface);
        border-radius: var(--md-sys-shape-extra-large) var(--md-sys-shape-extra-large) 0 0;
        border-top: 2px solid var(--md-sys-color-outline-variant);
        padding: 16px 16px calc(16px + env(safe-area-inset-bottom, 0px));
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .cabecera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }

      .titulo {
        margin: 0;
        font-size: 1rem;
        font-weight: 700;
      }

      .visor {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        padding: 12px 16px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface-container-highest);
        border: 2px solid var(--md-sys-color-outline);
        font-family: var(--md-sys-typescale-mono);
        font-size: 1.75rem;
        font-weight: 700;
      }

      .unidad {
        font-size: 1rem;
        color: var(--md-sys-color-on-surface-variant);
        margin-left: 8px;
      }

      .error {
        margin: 0;
        color: var(--md-sys-color-error);
        font-size: 0.875rem;
        font-weight: 600;
      }

      .grilla {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: var(--ieba-touch-gap);
      }

      button {
        font-family: var(--md-sys-typescale-font);
        font-size: 1.25rem;
        font-weight: 700;
        border-radius: var(--md-sys-shape-medium);
        border: 1px solid var(--md-sys-color-outline-variant);
        min-height: 52px;
        min-width: var(--ieba-touch-min);
        cursor: pointer;
        touch-action: manipulation;
      }

      .tecla {
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
      }

      .tecla-sec {
        background: var(--md-sys-color-secondary-container);
        color: var(--md-sys-color-on-secondary-container);
        font-size: 1rem;
      }

      .acciones {
        display: flex;
        gap: var(--ieba-touch-gap);
      }

      .acciones.zurda {
        flex-direction: row-reverse;
      }

      .btn-cancelar {
        flex: 1;
        min-height: var(--ieba-touch-primary);
        background: var(--md-sys-color-surface-container-high);
        color: var(--md-sys-color-on-surface);
        font-size: 1rem;
      }

      .btn-confirmar {
        flex: 2;
        min-height: var(--ieba-touch-primary);
        background: var(--md-sys-color-primary);
        color: var(--md-sys-color-on-primary);
        border-color: var(--md-sys-color-primary);
        font-size: 1.05rem;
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

  /** Renderiza el teclado numérico anclado abajo. */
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
                    <div class="cabecera">
                      <h2 class="titulo">${this.etiqueta}</h2>
                      <button
                        type="button"
                        class="tecla-sec"
                        @click=${this.limpiar}
                        aria-label="Limpiar valor"
                      >
                        Limpiar
                      </button>
                    </div>

                    <div class="visor" aria-live="polite">
                      <span>${this.textoActual || '0'}</span>
                      <span class="unidad">${this.unidad}</span>
                    </div>

                    ${this.errorMensaje ? html`<p class="error" role="alert">${this.errorMensaje}</p>` : null}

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
                        class="tecla-sec"
                        @click=${this.borrarUno}
                        aria-label="Borrar último dígito"
                      >
                        ⌫
                      </button>
                    </div>

                    ${
                      this.permitirNegativo
                        ? html`
                            <button
                              type="button"
                              class="tecla-sec"
                              @click=${() => this.pulsarTecla('-')}
                            >
                              Cambiar signo (±)
                            </button>
                          `
                        : null
                    }

                    <div class=${`acciones ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
                      <button type="button" class="btn-cancelar" @click=${this.cerrar}>
                        Cancelar
                      </button>
                      <button type="button" class="btn-confirmar" @click=${this.confirmar}>
                        Confirmar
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
