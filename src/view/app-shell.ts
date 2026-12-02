import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import type { EntradaTransparencia } from '../model/core/tipos.js';
import type { TemaVisual } from '../model/repositorios/interfaces.js';
import type { AppViewModel, DestinoNavegacion, EstadoAppVm } from '../viewmodel/app-vm.js';
import {
  iconoAjustes,
  iconoAltoContraste,
  iconoAyuda,
  iconoCerrar,
  iconoCircuito,
  iconoFuga,
  iconoInforme,
  iconoLuna,
  iconoMedicion,
  iconoSol,
  iconoTablero,
} from './components/iconos.js';
import './components/hoja-inferior.js';
import './components/panel-transparencia.js';
import './components/teclado-numerico.js';
import './pages/vista-ajustes.js';
import './pages/vista-ayuda.js';
import './pages/vista-caida.js';
import './pages/vista-equipamiento.js';
import './pages/vista-fuga.js';
import './pages/vista-informe.js';
import './pages/vista-lazo-simple.js';
import './pages/vista-tablero.js';
import { RESET_SHADOW_CSS } from './styles/shadow-reset.js';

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
 * Shell raíz Material 3 de Calculadora eléctrica IEBA.
 * - 4 herramientas directas de una sola pantalla en la barra inferior / riel lateral:
 *   Caída ΔV · Lazo Ω · Fuga / MΩ · Informe.
 * - Ajustes, instrumento, puentes, tablas AEA y respaldo JSON en hoja modal desde la Top App Bar.
 */
export class IebaAppShell extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    appVm: { attribute: false },
    estadoApp: { state: true },
    teclado: { state: true },
    transparenciaEntradas: { state: true },
    tabAjustes: { state: true },
    ayudaAbierta: { state: true },
  };

  /** Estilos Material 3 fieles a la especificación de navegación adaptativa y snackbar. */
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
        min-height: var(--ieba-topbar-height);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 8px 6px 16px;
        background: var(--md-sys-color-surface);
        border-bottom: 1px solid var(--md-sys-color-outline-variant);
      }

      .titulo-grupo {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }

      .barra-superior h1 {
        margin: 0;
        font-size: 1.15rem;
        font-weight: 600;
        letter-spacing: -0.01em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .subtitulo {
        font-size: var(--md-sys-typescale-label-medium-size);
        color: var(--md-sys-color-on-surface-variant);
      }

      .acciones-top {
        display: flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
      }

      .btn-ayuda {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        min-height: 44px;
        padding: 0 12px;
        border-radius: var(--md-sys-shape-full);
        border: none;
        background: var(--md-sys-color-secondary-container);
        color: var(--md-sys-color-on-secondary-container);
        font-size: var(--md-sys-typescale-label-large-size);
        font-weight: 600;
        cursor: pointer;
        touch-action: manipulation;
      }

      .cuerpo {
        flex: 1;
        display: flex;
        flex-direction: column;
      }

      main {
        flex: 1;
        width: 100%;
        max-width: 780px;
        margin: 0 auto;
        padding: 14px 16px calc(var(--ieba-nav-height) + 20px);
      }

      @media print {
        .barra-superior,
        nav.navegacion,
        .snackbar,
        ieba-hoja-inferior,
        ieba-teclado-numerico {
          display: none !important;
        }

        main {
          max-width: none;
          padding: 0;
        }
      }

      /* Navigation Bar Material 3 (< 600 px) */
      nav.navegacion {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        height: var(--ieba-nav-height);
        padding: 8px 6px calc(8px + env(safe-area-inset-bottom, 0px));
        background: var(--md-sys-color-surface-container);
        border-top: 1px solid var(--md-sys-color-outline-variant);
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        gap: 2px;
        z-index: 50;
      }

      nav.navegacion.zurda {
        direction: rtl;
      }

      .nav-item {
        direction: ltr;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        min-height: var(--ieba-touch-min);
        border: none;
        background: transparent;
        color: var(--md-sys-color-on-surface-variant);
        font-size: var(--md-sys-typescale-label-medium-size);
        font-weight: 500;
        padding: 0;
        cursor: pointer;
        touch-action: manipulation;
      }

      .nav-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 52px;
        height: 32px;
        border-radius: var(--md-sys-shape-full);
        transition: background-color var(--md-sys-motion-fast) var(--md-sys-motion-standard);
      }

      .nav-item:hover .nav-pill {
        background: var(--md-sys-color-surface-container-highest);
      }

      .nav-item.activo {
        color: var(--md-sys-color-on-surface);
        font-weight: 700;
      }

      .nav-item.activo .nav-pill {
        background: var(--md-sys-color-secondary-container);
        color: var(--md-sys-color-on-secondary-container);
      }

      /* Navigation Rail Material 3 (>= 600 px) */
      @media (min-width: 600px) {
        .cuerpo {
          flex-direction: row;
        }

        .cuerpo.zurda {
          flex-direction: row-reverse;
        }

        nav.navegacion {
          position: sticky;
          top: var(--ieba-topbar-height);
          bottom: auto;
          left: auto;
          right: auto;
          width: var(--ieba-rail-width);
          height: calc(100dvh - var(--ieba-topbar-height));
          border-top: none;
          border-right: 1px solid var(--md-sys-color-outline-variant);
          display: flex;
          flex-direction: column;
          justify-content: flex-start;
          padding: 16px 8px;
          gap: 14px;
        }

        .cuerpo.zurda nav.navegacion {
          border-right: none;
          border-left: 1px solid var(--md-sys-color-outline-variant);
        }

        .nav-pill {
          width: 56px;
        }

        main {
          padding: 20px 28px 36px;
        }
      }

      .hoja-ajustes-tabs {
        margin-bottom: 14px;
      }

      .snackbar {
        position: fixed;
        left: 16px;
        right: 16px;
        bottom: calc(var(--ieba-nav-height) + 12px);
        max-width: 520px;
        margin: 0 auto;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 6px 8px 6px 16px;
        border-radius: var(--md-sys-shape-extra-small);
        background: var(--md-sys-color-inverse-surface);
        color: var(--md-sys-color-inverse-on-surface);
        box-shadow: var(--md-sys-elevation-3);
        font-size: var(--md-sys-typescale-body-medium-size);
        z-index: 1050;
      }

      @media (min-width: 600px) {
        .snackbar {
          bottom: 20px;
        }
      }

      .snackbar-acciones {
        display: flex;
        align-items: center;
        gap: 2px;
        flex-shrink: 0;
      }

      .btn-snack {
        min-height: var(--ieba-touch-min);
        padding: 0 12px;
        border: none;
        border-radius: var(--md-sys-shape-full);
        background: transparent;
        color: var(--md-sys-color-inverse-primary);
        font-size: var(--md-sys-typescale-label-large-size);
        font-weight: 700;
        cursor: pointer;
      }

      .btn-snack-cerrar {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: var(--ieba-touch-min);
        min-width: var(--ieba-touch-min);
        border: none;
        border-radius: var(--md-sys-shape-full);
        background: transparent;
        color: var(--md-sys-color-inverse-on-surface);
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
        padding: 10px 16px;
        background: var(--md-sys-color-primary);
        color: var(--md-sys-color-on-primary);
        border-radius: var(--md-sys-shape-full);
        text-decoration: none;
        font-weight: 600;
      }
    `,
  ];

  /** Referencia al ViewModel raíz. */
  declare appVm: AppViewModel | null;
  /** Instantánea reactiva del estado global. */
  declare estadoApp: EstadoAppVm | null;
  /** Estado del teclado numérico compartido. */
  declare teclado: EstadoTecladoHost;
  /** Entradas activas en la hoja inferior de transparencia. */
  declare transparenciaEntradas: readonly EntradaTransparencia[] | null;
  /** Subpestaña activa dentro de la hoja de Ajustes (general vs instrumento/puentes). */
  declare tabAjustes: 'general' | 'equipo';
  /** Controla si la hoja modal de Ayuda y guía de uso está visible. */
  declare ayudaAbierta: boolean;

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
    this.tabAjustes = 'general';
    this.ayudaAbierta = false;
  }

  /** Sincroniza el atributo `data-tema` en el documento raíz. */
  private sincronizarTemaDocumento(tema: string): void {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-tema', tema);
    }
  }

  /** Suscribe el shell al AppViewModel. */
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

  /** Cancela suscripción al desmontar. */
  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.cancelarSuscripcion?.();
  }

  /** Notifica al ViewModel raíz cuando hay una actualización del Service Worker lista. */
  mostrarActualizacionDisponible(aplicar: () => void): void {
    this.appVm?.notificarActualizacionSw(aplicar);
  }

  /** Cicla el tema visual en un toque (claro → oscuro → sol directo). */
  private ciclarTema(): void {
    const actual = this.estadoApp?.ajustes.tema ?? 'claro';
    const proximo: TemaVisual =
      actual === 'claro' ? 'oscuro' : actual === 'oscuro' ? 'sol' : 'claro';
    void this.appVm?.cambiarTema(proximo);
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

  /** Renderiza la navegación adaptativa M3, la herramienta activa, hojas modales y snackbar. */
  override render(): TemplateResult {
    const vm = this.appVm;
    const app = this.estadoApp;

    const destinos: readonly {
      readonly id: DestinoNavegacion;
      readonly etiqueta: string;
      readonly icono: () => TemplateResult;
    }[] = [
      { id: 'caida', etiqueta: 'Caída ΔV', icono: iconoCircuito },
      { id: 'lazo', etiqueta: 'Lazo Ω', icono: iconoMedicion },
      { id: 'fuga', etiqueta: 'Fuga / ID', icono: iconoFuga },
      { id: 'tablero', etiqueta: 'Tablero', icono: iconoTablero },
      { id: 'informe', etiqueta: 'Informe', icono: iconoInforme },
    ];

    const mano = app?.ajustes.mano ?? 'derecha';
    const tema = app?.ajustes.tema ?? 'claro';
    const etiquetaTema =
      tema === 'claro'
        ? 'Cambiar a tema oscuro'
        : tema === 'oscuro'
          ? 'Cambiar a alto contraste sol directo'
          : 'Cambiar a tema claro';

    return html`
      <div
        class="marco"
        @abrir-teclado=${this.manejarAbrirTeclado}
        @ver-transparencia=${this.manejarVerTransparencia}
        @abrir-ayuda=${() => {
          this.ayudaAbierta = true;
        }}
      >
        <a class="enlace-salto" href="#contenido-principal">Ir al contenido principal</a>

        <header class="barra-superior">
          <div class="titulo-grupo">
            <h1>Calculadora eléctrica IEBA</h1>
            <span class="subtitulo">Elegí abajo qué medir · offline</span>
          </div>
          <div class="acciones-top">
            <button
              type="button"
              class="btn-ayuda"
              aria-label="Ayuda y guía de uso"
              title="¿Qué hace cada pantalla?"
              @click=${() => {
                this.ayudaAbierta = true;
              }}
            >
              ${iconoAyuda('m3-icono-sm')}
              <span>Ayuda</span>
            </button>
            <button
              type="button"
              class="m3-icon-btn"
              aria-label=${etiquetaTema}
              title=${etiquetaTema}
              @click=${this.ciclarTema}
            >
              ${
                tema === 'claro'
                  ? iconoSol()
                  : tema === 'oscuro'
                    ? iconoLuna()
                    : iconoAltoContraste()
              }
            </button>
            <button
              type="button"
              class="m3-icon-btn"
              aria-label="Ajustes y equipo"
              title="Ajustes, instrumento y tablas"
              @click=${() => vm?.establecerAjustesAbiertos(true)}
            >
              ${iconoAjustes()}
            </button>
          </div>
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
                  class=${`nav-item ${app?.destino === d.id ? 'activo' : ''}`}
                  aria-current=${app?.destino === d.id ? 'page' : 'false'}
                  @click=${() => {
                    void vm?.navegar(d.id);
                  }}
                >
                  <span class="nav-pill" aria-hidden="true">${d.icono()}</span>
                  <span>${d.etiqueta}</span>
                </button>
              `,
            )}
          </nav>

          <main id="contenido-principal">
            ${
              !vm || !app
                ? html`<p class="m3-body">Inicializando Calculadora eléctrica IEBA…</p>`
                : app.destino === 'caida'
                  ? html`<ieba-vista-caida .appVm=${vm} .mano=${mano}></ieba-vista-caida>`
                  : app.destino === 'lazo'
                    ? html`<ieba-vista-lazo-simple
                        .appVm=${vm}
                        .mano=${mano}
                      ></ieba-vista-lazo-simple>`
                    : app.destino === 'fuga'
                      ? html`<ieba-vista-fuga .appVm=${vm} .mano=${mano}></ieba-vista-fuga>`
                      : app.destino === 'tablero'
                        ? html`<ieba-vista-tablero .appVm=${vm} .mano=${mano}></ieba-vista-tablero>`
                        : html`<ieba-vista-informe .appVm=${vm} .mano=${mano}></ieba-vista-informe>`
            }
          </main>
        </div>

        <!-- HOJA MODAL DE AJUSTES, INSTRUMENTO Y TABLAS -->
        <ieba-hoja-inferior
          .abierta=${app?.ajustesAbiertos ?? false}
          titulo="Ajustes, instrumento y tablas"
          @cerrar=${() => vm?.establecerAjustesAbiertos(false)}
        >
          <div class="m3-segmented hoja-ajustes-tabs" role="group" aria-label="Sección de ajustes">
            <button
              type="button"
              aria-pressed=${this.tabAjustes === 'general' ? 'true' : 'false'}
              @click=${() => {
                this.tabAjustes = 'general';
              }}
            >
              General y Tablas
            </button>
            <button
              type="button"
              aria-pressed=${this.tabAjustes === 'equipo' ? 'true' : 'false'}
              @click=${() => {
                this.tabAjustes = 'equipo';
              }}
            >
              Instrumento y Puentes
            </button>
          </div>

          ${
            vm
              ? this.tabAjustes === 'general'
                ? html`<ieba-vista-ajustes .appVm=${vm}></ieba-vista-ajustes>`
                : html`<ieba-vista-equipamiento
                    .appVm=${vm}
                    .mano=${mano}
                  ></ieba-vista-equipamiento>`
              : null
          }
        </ieba-hoja-inferior>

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

        <!-- HOJA MODAL DE AYUDA CONTEXTUAL Y GLOSARIO -->
        <ieba-hoja-inferior
          .abierta=${this.ayudaAbierta}
          titulo="Ayuda — Qué hace cada pantalla"
          @cerrar=${() => {
            this.ayudaAbierta = false;
          }}
        >
          <ieba-vista-ayuda
            .destinoActual=${app?.destino ?? 'caida'}
            @ir-desde-ayuda=${(ev: CustomEvent<{ destino: DestinoNavegacion }>) => {
              this.ayudaAbierta = false;
              void vm?.navegar(ev.detail.destino);
            }}
          ></ieba-vista-ayuda>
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
                      ${iconoCerrar('m3-icono-sm')}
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
