import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { formatearNumeroAr } from '../../model/core/formato.js';
import type { ManoDominante } from '../../model/repositorios/interfaces.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Componente experimental «control en arco»: deslizador radial que sigue el barrido natural
 * del pulgar desde la esquina inferior según la mano elegida.
 * - Opcional y desactivado por defecto.
 * - Incluye ajuste fino al alejar el dedo del radio nominal del arco.
 * - Semántica completa de slider accesible (ARIA + teclado) y botón visible de alternativa estándar.
 */
export class IebaControlArco extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    etiqueta: { type: String },
    unidad: { type: String },
    min: { type: Number },
    max: { type: Number },
    paso: { type: Number },
    valor: { type: Number },
    mano: { type: String },
    ajusteFinoActivo: { state: true },
  };

  /** Estilos Material 3 sin estilos inline (compatible con CSP estricta). */
  static override styles = [
    RESET_SHADOW_CSS,
    css`
      :host {
        display: block;
      }

      .contenedor {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 12px;
        border-radius: var(--md-sys-shape-large);
        background: var(--md-sys-color-surface-container-low);
        border: 1px solid var(--md-sys-color-outline-variant);
      }

      .encabezado {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }

      .valor-grande {
        font-family: var(--md-sys-typescale-mono);
        font-size: 1.5rem;
        font-weight: 700;
        color: var(--md-sys-color-primary);
      }

      .insignia {
        padding: 4px 10px;
        border-radius: var(--md-sys-shape-full);
        font-size: 0.78rem;
        font-weight: 700;
        background: var(--md-sys-color-tertiary-container);
        color: var(--md-sys-color-on-tertiary-container);
      }

      .insignia.fino {
        background: var(--md-sys-color-primary-container);
        color: var(--md-sys-color-on-primary-container);
      }

      .area-arco {
        display: flex;
        justify-content: flex-end;
        touch-action: none;
        user-select: none;
        cursor: pointer;
      }

      .area-arco.zurda {
        justify-content: flex-start;
      }

      svg {
        width: 220px;
        height: 220px;
        overflow: visible;
      }

      .pista {
        fill: none;
        stroke: var(--md-sys-color-surface-container-highest);
        stroke-width: 24;
        stroke-linecap: round;
      }

      .pista-fino {
        fill: none;
        stroke: var(--md-sys-color-outline-variant);
        stroke-width: 2;
        stroke-dasharray: 5 5;
      }

      .progreso {
        fill: none;
        stroke: var(--md-sys-color-primary);
        stroke-width: 24;
        stroke-linecap: round;
      }

      .pulgar {
        fill: var(--md-sys-color-on-primary);
        stroke: var(--md-sys-color-primary);
        stroke-width: 6;
      }

      .pie {
        display: flex;
        gap: var(--ieba-touch-gap);
        flex-wrap: wrap;
      }

      .pie.zurda {
        flex-direction: row-reverse;
      }

      button {
        min-height: var(--ieba-touch-min);
        padding: 0 14px;
        border-radius: var(--md-sys-shape-full);
        border: 1px solid var(--md-sys-color-outline);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
        font-weight: 600;
        cursor: pointer;
        touch-action: manipulation;
      }

      .btn-primario {
        min-height: var(--ieba-touch-primary);
        background: var(--md-sys-color-primary);
        color: var(--md-sys-color-on-primary);
        border-color: var(--md-sys-color-primary);
        flex: 1;
      }

      .ayuda {
        margin: 0;
        font-size: 0.82rem;
        color: var(--md-sys-color-on-surface-variant);
      }
    `,
  ];

  /** Nombre accesible de la magnitud controlada. */
  declare etiqueta: string;
  /** Unidad física anunciada al lector de pantalla. */
  declare unidad: string;
  /** Valor mínimo del arco. */
  declare min: number;
  /** Valor máximo del arco. */
  declare max: number;
  /** Incremento grueso por defecto. */
  declare paso: number;
  /** Valor numérico actual. */
  declare valor: number;
  /** Mano predominante (centra el pivote en esquina inferior derecha o izquierda). */
  declare mano: ManoDominante;
  /** Indica si el dedo se alejó del arco activando el modo de ajuste fino (x0,1). */
  declare ajusteFinoActivo: boolean;

  /** Estado interno de arrastre para modo de ajuste fino relativo. */
  private arrastrando = false;
  /** Último ángulo registrado durante el arrastre fino. */
  private ultimoAnguloRad = 0;

  /** Inicializa valores por defecto. */
  constructor() {
    super();
    this.etiqueta = 'Valor en arco';
    this.unidad = 'Ω';
    this.min = 0;
    this.max = 2;
    this.paso = 0.01;
    this.valor = 0.42;
    this.mano = 'derecha';
    this.ajusteFinoActivo = false;
  }

  /** Acota y redondea un número al paso solicitado. */
  private acotarYRedondear(nuevoValor: number, pasoAplicado: number): number {
    const acotado = Math.min(this.max, Math.max(this.min, nuevoValor));
    const pasos = Math.round((acotado - this.min) / pasoAplicado);
    const resultado = this.min + pasos * pasoAplicado;
    return Number(Math.min(this.max, Math.max(this.min, resultado)).toFixed(4));
  }

  /** Actualiza el valor y dispara el evento `cambio-valor`. */
  private emitirValor(nuevoValor: number): void {
    if (nuevoValor === this.valor) return;
    this.valor = nuevoValor;
    this.dispatchEvent(
      new CustomEvent<{ valor: number }>('cambio-valor', {
        detail: { valor: this.valor },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Calcula ángulo y radio respecto al pivote en la esquina inferior según la mano. */
  private procesarPuntero(evento: PointerEvent, esInicio: boolean): void {
    const svg = this.shadowRoot?.querySelector('svg');
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const pivoteX = this.mano === 'derecha' ? rect.right - 20 : rect.left + 20;
    const pivoteY = rect.bottom - 20;

    const dx = this.mano === 'derecha' ? pivoteX - evento.clientX : evento.clientX - pivoteX;
    const dy = pivoteY - evento.clientY;
    const radio = Math.hypot(dx, dy);
    // Ángulo normalizado entre 0 (horizontal) y π/2 (vertical)
    const angulo = Math.min(Math.PI / 2, Math.max(0, Math.atan2(Math.max(0, dy), Math.max(0, dx))));

    // Si el dedo se aleja del radio nominal (140 px) hacia afuera (> 175 px) o hacia adentro (< 95 px),
    // se activa el modo de ajuste fino (paso / 10 y menor sensibilidad angular).
    const modoFino = radio > 175 || radio < 95;
    this.ajusteFinoActivo = modoFino;

    if (modoFino && !esInicio) {
      const deltaAngulo = angulo - this.ultimoAnguloRad;
      const fraccionFina = (deltaAngulo / (Math.PI / 2)) * 0.15;
      const pasoFino = Math.max(0.001, this.paso / 10);
      const candidato = this.valor + fraccionFina * (this.max - this.min);
      this.emitirValor(this.acotarYRedondear(candidato, pasoFino));
    } else if (!modoFino) {
      const fraccion = angulo / (Math.PI / 2);
      const candidato = this.min + fraccion * (this.max - this.min);
      this.emitirValor(this.acotarYRedondear(candidato, this.paso));
    }

    this.ultimoAnguloRad = angulo;
  }

  /** Inicia arrastre táctil o con mouse sobre el arco. */
  private manejarPointerDown(evento: PointerEvent): void {
    this.arrastrando = true;
    const destino = evento.currentTarget as HTMLElement | null;
    destino?.setPointerCapture?.(evento.pointerId);
    this.procesarPuntero(evento, true);
  }

  /** Actualiza el arco mientras se arrastra el dedo. */
  private manejarPointerMove(evento: PointerEvent): void {
    if (!this.arrastrando) return;
    this.procesarPuntero(evento, false);
  }

  /** Finaliza el arrastre y limpia el indicador de ajuste fino. */
  private manejarPointerUp(): void {
    this.arrastrando = false;
    this.ajusteFinoActivo = false;
  }

  /** Control completo por teclado para cumplimiento WCAG 2.2 AA (`role="slider"`). */
  private manejarTeclado(evento: KeyboardEvent): void {
    const pasoActual = evento.shiftKey ? Math.max(0.001, this.paso / 10) : this.paso;
    let nuevo: number | null = null;
    if (evento.key === 'ArrowRight' || evento.key === 'ArrowUp') {
      nuevo = this.acotarYRedondear(this.valor + pasoActual, pasoActual);
    } else if (evento.key === 'ArrowLeft' || evento.key === 'ArrowDown') {
      nuevo = this.acotarYRedondear(this.valor - pasoActual, pasoActual);
    } else if (evento.key === 'PageUp') {
      nuevo = this.acotarYRedondear(this.valor + this.paso * 10, this.paso);
    } else if (evento.key === 'PageDown') {
      nuevo = this.acotarYRedondear(this.valor - this.paso * 10, this.paso);
    } else if (evento.key === 'Home') {
      nuevo = this.min;
    } else if (evento.key === 'End') {
      nuevo = this.max;
    }
    if (nuevo !== null) {
      evento.preventDefault();
      this.emitirValor(nuevo);
    }
  }

  /** Confirma el valor actual del arco hacia el componente padre. */
  private confirmar(): void {
    this.dispatchEvent(
      new CustomEvent<{ valor: number }>('confirmar', {
        detail: { valor: this.valor },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Solicita volver al teclado numérico estándar como alternativa accesible. */
  private abrirAlternativaTeclado(): void {
    this.dispatchEvent(new CustomEvent('usar-teclado', { bubbles: true, composed: true }));
  }

  /** Renderiza el deslizador radial accesible en SVG con modo de ajuste fino. */
  override render(): TemplateResult {
    const rango = Math.max(1e-9, this.max - this.min);
    const fraccion = Math.min(1, Math.max(0, (this.valor - this.min) / rango));
    const angulo = fraccion * (Math.PI / 2);

    // Coordenadas SVG (viewBox 0 0 220 220), radio nominal 140
    const cx = this.mano === 'derecha' ? 200 : 20;
    const cy = 200;
    const r = 140;

    const inicioX = this.mano === 'derecha' ? cx - r : cx + r;
    const inicioY = cy;
    const finX = cx;
    const finY = cy - r;

    const puntoX = this.mano === 'derecha' ? cx - r * Math.cos(angulo) : cx + r * Math.cos(angulo);
    const puntoY = cy - r * Math.sin(angulo);

    const barrido = this.mano === 'derecha' ? 1 : 0;
    const rutaTotal = `M ${inicioX} ${inicioY} A ${r} ${r} 0 0 ${barrido} ${finX} ${finY}`;
    const rutaProgreso =
      fraccion > 0.001
        ? `M ${inicioX} ${inicioY} A ${r} ${r} 0 0 ${barrido} ${puntoX.toFixed(1)} ${puntoY.toFixed(1)}`
        : '';

    const rFino = 178;
    const fInicioX = this.mano === 'derecha' ? cx - rFino : cx + rFino;
    const fFinY = cy - rFino;
    const rutaFino = `M ${fInicioX} ${cy} A ${rFino} ${rFino} 0 0 ${barrido} ${cx} ${fFinY}`;

    const textoValor = `${formatearNumeroAr(this.valor, 3)} ${this.unidad}`.trim();

    return html`
      <div class="contenedor">
        <div class="encabezado">
          <span class="valor-grande">${textoValor}</span>
          <span class=${`insignia ${this.ajusteFinoActivo ? 'fino' : ''}`}>
            ${this.ajusteFinoActivo ? 'Ajuste fino activo (×0,1)' : 'Control en arco (experimental)'}
          </span>
        </div>

        <div
          class=${`area-arco ${this.mano === 'izquierda' ? 'zurda' : ''}`}
          role="slider"
          tabindex="0"
          aria-label=${this.etiqueta}
          aria-valuemin=${String(this.min)}
          aria-valuemax=${String(this.max)}
          aria-valuenow=${String(this.valor)}
          aria-valuetext=${textoValor}
          @pointerdown=${this.manejarPointerDown}
          @pointermove=${this.manejarPointerMove}
          @pointerup=${this.manejarPointerUp}
          @pointercancel=${this.manejarPointerUp}
          @keydown=${this.manejarTeclado}
        >
          <svg viewBox="0 0 220 220" aria-hidden="true">
            <path class="pista-fino" d=${rutaFino}></path>
            <path class="pista" d=${rutaTotal}></path>
            <path class="progreso" d=${rutaProgreso}></path>
            <circle class="pulgar" cx=${puntoX.toFixed(1)} cy=${puntoY.toFixed(1)} r="16"></circle>
          </svg>
        </div>

        <p class="ayuda">
          Deslizá el pulgar sobre el arco. Alejá el dedo del arco (hacia la línea punteada) para
          ajuste fino; con teclado usá flechas o Shift+flechas.
        </p>

        <div class=${`pie ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
          <button type="button" @click=${this.abrirAlternativaTeclado}>Usar teclado</button>
          <button type="button" class="btn-primario" @click=${this.confirmar}>
            Confirmar ${textoValor}
          </button>
        </div>
      </div>
    `;
  }
}

if (!customElements.get('ieba-control-arco')) {
  customElements.define('ieba-control-arco', IebaControlArco);
}
