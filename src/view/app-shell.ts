import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import type { EntradaTransparencia } from '../model/core/tipos.js';
import type { AppViewModel, DestinoNavegacion, EstadoAppVm } from '../viewmodel/app-vm.js';
import { RESET_SHADOW_CSS } from './styles/shadow-reset.js';
import './components/hoja-inferior.js';
import './components/panel-transparencia.js';
import './components/teclado-numerico.js';
import './pages/vista-ajustes.js';
import './pages/vista-circuito.js';
import './pages/vista-equipamiento.js';
import './pages/vista-medicion.js';

/**
 * Solicitud interna para abrir el teclado numérico anclado abajo.
 */
interface EstadoTecladoHost {
  readonly abierto: boolean;
  readonly etiqueta: string;
  readonly unidad: string;
  readonly valorInicial: string;
  readonly permitirNegativo: boolean;
  readonly alConfirmar: ((valor: number) => void) | null;
}

/**
 * Componente shell raíz Material 3 de Calculadora eléctrica IEBA.
 * Adapta navegación según clase de tamaño de ventana:
 * - Compacto (< 600 px): barra de navegación inferior con 4 destinos.
 * - Medio y Expandido (>= 600 px): riel de navegación lateral (Navigation Rail).
 */
export class IebaAppShell extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    appVm: { attribute: false },
    estadoApp: { state: true },
    teclado: { state: true },
    transparenciaEntradas: { state: true },
  };

  /** Estilos adaptativos Material 3 con clases de tamaño de ventana y alto contraste. */
  static override styles = [
    RESET_SHADOW_CSS,
    css`
      :host {
        display: block;
        min-height: 100dvh;
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
      }

      .marco {
        display: flex;
        flex-direction: column;
        min-height: 100dvh;
      }

      .barra-superior {
        position: sticky;
        top: 0;
        z-index: 20;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 16px;
        background: var(--md-sys-color-surface-container);
        border-bottom: 1px solid var(--md-sys-color-outline-variant);
      }

      .barra-superior h1 {
        margin: 0;
        font-size: 1.08rem;
        font-weight: 800;
      }

      .insignia-offline {
        padding: 4px 10px;
        border-radius: var(--md-sys-shape-full);
        background: var(--md-sys-color-secondary-container);
        color: var(--md-sys-color-on-secondary-container);
        font-size: 0.76rem;
        font-weight: 700;
      }

      .cuerpo {
        flex: 1;
        display: flex;
        flex-direction: column;
      }

      main {
        flex: 1;
        width: 100%;
        max-width: 920px;
        margin: 0 auto;
        padding: 14px 14px calc(var(--ieba-nav-height) + 18px);
      }

      /* Navegación inferior para clase de ventana compacta (< 600 px) */
      nav.navegacion {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        height: var(--ieba-nav-height);
        padding: 6px 8px env(safe-area-inset-bottom, 6px);
        background: var(--md-sys-color-surface-container);
        border-top: 1px solid var(--md-sys-color-outline-variant);
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 6px;
        z-index: 50;
      }

      nav.navegacion.zurda {
        direction: rtl;
      }

      nav.navegacion button {
        direction: ltr;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        min-height: var(--ieba-touch-min);
        border: none;
        border-radius: var(--md-sys-shape-full);
        background: transparent;
        color: var(--md-sys-color-on-surface-variant);
        font-family: var(--md-sys-typescale-font);
        font-size: 0.78rem;
        font-weight: 700;
        cursor: pointer;
        touch-action: manipulation;
      }

      nav.navegacion button.activo {
        background: var(--md-sys-color-primary-container);
        color: var(--md-sys-color-on-primary-container);
      }

      .icono-nav {
        font-size: 1.15rem;
        line-height: 1;
      }

      /* Clase de tamaño de ventana Medio y Expandido (>= 600 px): Riel de navegación lateral */
      @media (min-width: 600px) {
        .cuerpo {
          flex-direction: row;
        }

        .cuerpo.zurda {
          flex-direction: row-reverse;
        }

        nav.navegacion {
          position: sticky;
          top: 52px;
          bottom: auto;
          left: auto;
          right: auto;
          width: var(--ieba-rail-width);
          height: calc(100dvh - 52px);
          border-top: none;
          border-right: 1px solid var(--md-sys-color-outline-variant);
          display: flex;
          flex-direction: column;
          justify-content: flex-start;
          padding: 12px 6px;
          gap: 10px;
        }

        .cuerpo.zurda nav.navegacion {
          border-right: none;
          border-left: 1px solid var(--md-sys-color-outline-variant);
        }

        main {
          padding: 18px 24px 32px;
        }
      }

      .snackbar {
        position: fixed;
        left: 16px;
        right: 16px;
        bottom: calc(var(--ieba-nav-height) + 12px);
        max-width: 560px;
        margin: 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 14px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-inverse-surface);
        color: var(--md-sys-color-inverse-on-surface);
        z-index: 1050;
      }

      @media (min-width: 600px) {
        .snackbar {
          bottom: 20px;
        }
      }

      .snackbar-acciones {
        display: flex;
        gap: 8px;
        align-items: center;
      }

      .btn-snack {
        min-height: var(--ieba-touch-min);
        padding: 0 14px;
        border: none;
        border-radius: var(--md-sys-shape-full);
        background: var(--md-sys-color-inverse-primary);
        color: var(--md-sys-color-on-primary-container);
        font-weight: 800;
        cursor: pointer;
      }

      .btn-snack-cerrar {
        min-height: var(--ieba-touch-min);
        min-width: var(--ieba-touch-min);
        border: none;
        border-radius: var(--md-sys-shape-full);
        background: transparent;
        color: var(--md-sys-color-inverse-on-surface);
        font-size: 1.1rem;
        font-weight: 700;
        cursor: pointer;
      }

      .enlace-salto {
        position: absolute;
        left: -9999px;
      }

      .enlace-salto:focus {
        left: 8px;
        top: 8px;
        z-index: 2000;
        padding: 10px 14px;
        background: var(--md-sys-color-primary);
        color: var(--md-sys-color-on-primary);
        border-radius: var(--md-sys-shape-small);
      }
    `,
  ];

  /** Referencia al ViewModel raíz inyectada desde `main.ts` o pruebas. */
  declare appVm: AppViewModel | null;
  /** Instantánea reactiva del estado global. */
  declare estadoApp: EstadoAppVm | null;
  /** Estado del teclado numérico compartido. */
  declare teclado: EstadoTecladoHost;
  /** Entradas activas en la hoja inferior de transparencia (null si cerrada). */
  declare transparenciaEntradas: readonly EntradaTransparencia[] | null;

  /** Cancelador de suscripción al ViewModel raíz. */
  private cancelarSuscripcion: (() => void) | null = null;

  /** Inicializa el estado local del shell. */
  constructor() {
    super();
    this.appVm = null;
    this.estadoApp = null;
    this.teclado = {
      abierto: false,
      etiqueta: '',
      unidad: '',
      valorInicial: '',
      permitirNegativo: false,
      alConfirmar: null,
    };
    this.transparenciaEntradas = null;
  }

  /** Aplica el atributo `data-tema` al documento raíz cuando cambia el tema visual. */
  private sincronizarTemaDocumento(tema: string): void {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-tema', tema);
    }
  }

  /** Suscribe el shell al AppViewModel cuando se asigna la propiedad `appVm`. */
  protected override willUpdate(cambiadas: Map<string, unknown>): void {
    if (cambiadas.has('appVm')) {
      this.cancelarSuscripcion?.();
      this.cancelarSuscripcion = null;
      if (this.appVm) {
        this.estadoApp = this.appVm.estado.obtener();
        this.sincronizarTemaDocumento(this.estadoApp.ajustes.tema);
        this.cancelarSuscripcion = this.appVm.estado.suscribir((nuevo) => {
          this.estadoApp = nuevo;
          this.sincronizarTemaDocumento(nuevo.ajustes.tema);
        });
      }
    }
  }

  /** Limpia suscripciones al desconectar. */
  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.cancelarSuscripcion?.();
  }

  /** Notifica al ViewModel raíz cuando hay una actualización del Service Worker lista. */
  mostrarActualizacionDisponible(aplicar: () => void): void {
    this.appVm?.notificarActualizacionSw(aplicar);
  }

  /** Abre el teclado numérico inferior al recibir el evento desde cualquier vista hija. */
  private manejarAbrirTeclado(
    ev: CustomEvent<{
      etiqueta: string;
      unidad: string;
      valorInicial: string;
      permitirNegativo?: boolean;
      alConfirmar: (valor: number) => void;
    }>,
  ): void {
    this.teclado = {
      abierto: true,
      etiqueta: ev.detail.etiqueta,
      unidad: ev.detail.unidad,
      valorInicial: ev.detail.valorInicial,
      permitirNegativo: ev.detail.permitirNegativo ?? false,
      alConfirmar: ev.detail.alConfirmar,
    };
  }

  /** Abre la hoja inferior de transparencia al recibir el evento desde cualquier vista hija. */
  private manejarVerTransparencia(
    ev: CustomEvent<{ entradas: readonly EntradaTransparencia[] }>,
  ): void {
    this.transparenciaEntradas = ev.detail.entradas;
  }

  /** Renderiza la navegación adaptativa, la vista activa, hojas inferiores, teclado y snackbar. */
  override render(): TemplateResult {
    const vm = this.appVm;
    const app = this.estadoApp;

    const destinos: readonly {
      readonly id: DestinoNavegacion;
      readonly etiqueta: string;
      readonly icono: string;
    }[] = [
      { id: 'circuito', etiqueta: 'Circuito', icono: '⚡' },
      { id: 'medicion', etiqueta: 'Medición', icono: 'Ω' },
      { id: 'equipo', etiqueta: 'Equipo', icono: '🔧' },
      { id: 'ajustes', etiqueta: 'Ajustes', icono: '⚙' },
    ];

    const mano = app?.ajustes.mano ?? 'derecha';

    return html`
      <div
        class="marco"
        @abrir-teclado=${this.manejarAbrirTeclado}
        @ver-transparencia=${this.manejarVerTransparencia}
      >
        <a class="enlace-salto" href="#contenido-principal">Ir al contenido principal</a>

        <header class="barra-superior">
          <h1>Calculadora eléctrica IEBA</h1>
          <span class="insignia-offline">v1 · Lazo y ΔV</span>
        </header>

        <div class=${`cuerpo ${mano === 'izquierda' ? 'zurda' : ''}`}>
          <nav
            class=${`navegacion ${mano === 'izquierda' ? 'zurda' : ''}`}
            aria-label="Navegación principal"
          >
            ${destinos.map(
              (d) => html`
                <button
                  type="button"
                  class=${app?.destino === d.id ? 'activo' : ''}
                  aria-current=${app?.destino === d.id ? 'page' : 'false'}
                  @click=${() => {
                    void vm?.navegar(d.id);
                  }}
                >
                  <span class="icono-nav" aria-hidden="true">${d.icono}</span>
                  <span>${d.etiqueta}</span>
                </button>
              `,
            )}
          </nav>

          <main id="contenido-principal">
            ${
              !vm || !app
                ? html`<p>Inicializando Calculadora eléctrica IEBA…</p>`
                : app.destino === 'circuito'
                  ? html`<ieba-vista-circuito .appVm=${vm} .mano=${mano}></ieba-vista-circuito>`
                  : app.destino === 'medicion'
                    ? html`
                        <ieba-vista-medicion
                          .appVm=${vm}
                          .mano=${mano}
                          .controlArcoHabilitado=${app.ajustes.controlArcoHabilitado}
                          .pantallaActiva=${app.pantallaActiva}
                          .pantallaActivaSoportada=${app.pantallaActivaSoportada}
                        ></ieba-vista-medicion>
                      `
                    : app.destino === 'equipo'
                      ? html`
                          <ieba-vista-equipamiento
                            .appVm=${vm}
                            .mano=${mano}
                          ></ieba-vista-equipamiento>
                        `
                      : html`<ieba-vista-ajustes .appVm=${vm}></ieba-vista-ajustes>`
            }
          </main>
        </div>

        <ieba-teclado-numerico
          .abierto=${this.teclado.abierto}
          .etiqueta=${this.teclado.etiqueta}
          .unidad=${this.teclado.unidad}
          .valorInicial=${this.teclado.valorInicial}
          .permitirNegativo=${this.teclado.permitirNegativo}
          .mano=${mano}
          @confirmar=${(ev: CustomEvent<{ valor: number }>) => {
            const cb = this.teclado.alConfirmar;
            this.teclado = { ...this.teclado, abierto: false, alConfirmar: null };
            cb?.(ev.detail.valor);
          }}
          @cerrar=${() => {
            this.teclado = { ...this.teclado, abierto: false, alConfirmar: null };
          }}
        ></ieba-teclado-numerico>

        <ieba-hoja-inferior
          .abierta=${this.transparenciaEntradas !== null}
          titulo="Transparencia: fórmulas y supuestos"
          @cerrar=${() => {
            this.transparenciaEntradas = null;
          }}
        >
          <ieba-panel-transparencia
            .entradas=${this.transparenciaEntradas ?? []}
          ></ieba-panel-transparencia>
        </ieba-hoja-inferior>

        ${
          app?.snackbar
            ? html`
                <div class="snackbar" role="status" aria-live="polite">
                  <span>${app.snackbar.mensaje}</span>
                  <div class="snackbar-acciones">
                    ${
                      app.snackbar.textoAccion && app.snackbar.alAccionar
                        ? html`
                            <button
                              type="button"
                              class="btn-snack"
                              @click=${() => {
                                app.snackbar?.alAccionar?.();
                                vm?.cerrarSnackbar();
                              }}
                            >
                              ${app.snackbar.textoAccion}
                            </button>
                          `
                        : null
                    }
                    <button
                      type="button"
                      class="btn-snack-cerrar"
                      aria-label="Cerrar aviso"
                      @click=${() => vm?.cerrarSnackbar()}
                    >
                      ×
                    </button>
                  </div>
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
