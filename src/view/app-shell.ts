import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { obtenerModulosActivos } from '../model/modulos/registro.js';

/**
 * Componente raíz de la aplicación Calculadora eléctrica IEBA (esqueleto Hito 1).
 * Solo renderiza de forma declarativa y muestra avisos de actualización del Service Worker.
 */
export class IebaAppShell extends LitElement {
  /** Declaración reactiva de estado interno sin depender de decoradores experimentales. */
  static override properties: PropertyDeclarations = {
    actualizacionDisponible: { state: true },
  };
  /** Estilos encapsulados usando tokens Material 3. */
  static override styles = css`
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100dvh;
      background: var(--md-sys-color-surface);
      color: var(--md-sys-color-on-surface);
    }

    header {
      padding: 16px 20px;
      background: var(--md-sys-color-surface-container);
      border-bottom: 1px solid var(--md-sys-color-outline-variant);
    }

    h1 {
      margin: 0;
      font-size: 1.25rem;
      font-weight: 700;
    }

    main {
      flex: 1;
      padding: 20px;
      max-width: 960px;
      width: 100%;
      margin: 0 auto;
    }

    .tarjeta {
      padding: 16px;
      border-radius: var(--md-sys-shape-large);
      background: var(--md-sys-color-surface-container-low);
      border: 1px solid var(--md-sys-color-outline-variant);
    }

    .snackbar {
      position: fixed;
      left: 16px;
      right: 16px;
      bottom: 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 16px;
      border-radius: var(--md-sys-shape-medium);
      background: var(--md-sys-color-inverse-surface);
      color: var(--md-sys-color-inverse-on-surface);
      z-index: 1000;
    }

    .btn-actualizar {
      min-height: var(--ieba-touch-min);
      padding: 0 16px;
      border: none;
      border-radius: var(--md-sys-shape-full);
      background: var(--md-sys-color-inverse-primary);
      color: var(--md-sys-color-on-primary-container);
      font-weight: 700;
      cursor: pointer;
    }
  `;

  /** Indica si hay una nueva versión del Service Worker lista para activar. */
  declare actualizacionDisponible: boolean;

  /** Función proporcionada por el registrador de SW para activar la nueva versión. */
  private aplicarActualizacionFn: (() => void) | null = null;

  /** Inicializa el estado por defecto respetando los descriptores reactivos de Lit. */
  constructor() {
    super();
    this.actualizacionDisponible = false;
  }

  /**
   * Muestra el snackbar de actualización disponible y guarda la acción para aplicarla.
   * @param aplicar Función que activa el nuevo Service Worker.
   */
  mostrarActualizacionDisponible(aplicar: () => void): void {
    this.aplicarActualizacionFn = aplicar;
    this.actualizacionDisponible = true;
  }

  /** Ejecuta la actualización del Service Worker cuando el usuario presiona el botón. */
  private manejarActualizar(): void {
    this.aplicarActualizacionFn?.();
  }

  /** Renderiza la estructura base accesible de la PWA. */
  override render(): TemplateResult {
    const modulos = obtenerModulosActivos();
    return html`
      <div class="app-raiz">
        <header>
          <h1>Calculadora eléctrica IEBA</h1>
        </header>
        <main>
          <section class="tarjeta" aria-label="Módulo activo">
            ${modulos.map(
              (modulo) => html`
                <h2>${modulo.nombre}</h2>
                <p>${modulo.descripcion}</p>
              `,
            )}
          </section>
        </main>
        ${
          this.actualizacionDisponible
            ? html`
                <div class="snackbar" role="status" aria-live="polite">
                  <span>Hay una versión nueva disponible.</span>
                  <button class="btn-actualizar" type="button" @click=${this.manejarActualizar}>
                    Actualizar
                  </button>
                </div>
              `
            : null
        }
      </div>
    `;
  }
}

if (!customElements.get('ieba-app')) {
  customElements.define('ieba-app', IebaAppShell);
}

declare global {
  interface HTMLElementTagNameMap {
    'ieba-app': IebaAppShell;
  }
}
