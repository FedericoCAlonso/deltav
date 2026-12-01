import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { etiquetaZonaInterpretacion } from '../../model/core/tipos.js';
import type { ManoDominante } from '../../model/repositorios/interfaces.js';
import type { AppViewModel } from '../../viewmodel/app-vm.js';
import type { EstadoInformeVm } from '../../viewmodel/informe-vm.js';
import { iconoAdvertencia, iconoCheck, iconoCopiar, iconoError } from '../components/iconos.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Pantalla 4: Cuaderno de Obra / Informe.
 * Reúne las mediciones guardadas desde Caída ΔV, Lazo Ω y Fuga/Megóhmetro
 * y permite copiar un resumen prolijo en texto para WhatsApp, correo o protocolo.
 */
export class IebaVistaInforme extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    appVm: { attribute: false },
    mano: { type: String },
    estado: { state: true },
  };

  /** Estilos Material 3 limpios tipo lista de tarjetas elevadas. */
  static override styles = [
    RESET_SHADOW_CSS,
    css`
      :host {
        display: block;
      }

      .contenedor {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .item-informe {
        padding: 14px 16px;
        border-radius: var(--md-sys-shape-large);
        background: var(--md-sys-color-surface-container-lowest);
        box-shadow: var(--md-sys-elevation-1);
        border: 1px solid var(--md-sys-color-outline-variant);
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .cabecera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }

      .valor {
        font-size: 1.05rem;
        font-weight: 700;
        color: var(--md-sys-color-primary);
      }

      .pie-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        margin-top: 4px;
      }

      .fila-acciones {
        display: flex;
        gap: var(--ieba-touch-gap);
        flex-wrap: wrap;
      }

      .fila-acciones.zurda {
        flex-direction: row-reverse;
      }

      .btn-grow {
        flex: 1;
      }
    `,
  ];

  /** Referencia al ViewModel raíz. */
  declare appVm: AppViewModel | null;
  /** Preferencia de mano. */
  declare mano: ManoDominante;
  /** Estado reactivo del informe. */
  declare estado: EstadoInformeVm | null;

  private cancelarSub: (() => void) | null = null;

  /** Inicializa propiedades por defecto. */
  constructor() {
    super();
    this.appVm = null;
    this.mano = 'derecha';
    this.estado = null;
  }

  /** Suscribe la vista al InformeViewModel. */
  protected override willUpdate(cambiadas: Map<string, unknown>): void {
    if (cambiadas.has('appVm')) {
      this.cancelarSub?.();
      this.cancelarSub = null;
      if (this.appVm) {
        this.estado = this.appVm.informeVm.estado.obtener();
        this.cancelarSub = this.appVm.informeVm.estado.suscribir((nuevo) => {
          this.estado = nuevo;
        });
      }
    }
  }

  /** Limpia suscripción al desmontar. */
  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.cancelarSub?.();
  }

  /** Copia el informe en texto plano al portapapeles con confirmación por snackbar. */
  private async copiarResumen(vm: AppViewModel): Promise<void> {
    const texto = vm.informeVm.generarTextoInforme();
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(texto);
        vm.mostrarSnackbar('Resumen copiado al portapapeles.');
        return;
      }
    } catch {
      // Degradación a descarga de texto si el portapapeles no está disponible
    }
    const enlace = document.createElement('a');
    enlace.href = `data:text/plain;charset=utf-8,${encodeURIComponent(texto)}`;
    enlace.download = `informe-ieba-${new Date().toISOString().slice(0, 10)}.txt`;
    enlace.click();
    vm.mostrarSnackbar('Resumen descargado como archivo de texto.');
  }

  /** Renderiza el cuaderno de Obra / Informe. */
  override render(): TemplateResult {
    const est = this.estado;
    const vm = this.appVm;
    if (!est || !vm) return html`<div class="contenedor"></div>`;

    return html`
      <div class="contenedor">
        <section class="m3-card" aria-label="Datos de la obra">
          <div class="m3-field-group">
            <label class="m3-field-label" for="nombre-obra-inf">Nombre de la obra / cliente</label>
            <input
              id="nombre-obra-inf"
              class="m3-input"
              type="text"
              .value=${est.nombreObra}
              @input=${(ev: Event) =>
                vm.informeVm.cambiarNombreObra((ev.target as HTMLInputElement).value)}
            />
          </div>

          <div class=${`fila-acciones ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
            <button
              type="button"
              class="m3-btn m3-btn-lg m3-btn-filled btn-grow"
              @click=${() => void this.copiarResumen(vm)}
            >
              ${iconoCopiar()} Copiar resumen para informe (${est.entradas.length})
            </button>
          </div>
        </section>

        ${
          est.entradas.length === 0
            ? html`
                <section class="m3-card-outlined">
                  <h2 class="m3-title-medium">Todavía no guardaste mediciones</h2>
                  <p class="m3-body">
                    Desde <strong>Caída ΔV</strong>, <strong>Lazo Ω</strong> o
                    <strong>Fuga / MΩ</strong> tocá «Guardar en informe» para ir armando el listado
                    de circuitos de esta obra.
                  </p>
                </section>
              `
            : est.entradas.map(
                (item) => html`
                  <article class="item-informe">
                    <div class="cabecera">
                      <h3 class="m3-title-medium">${item.sector}</h3>
                      ${
                        item.zona
                          ? html`
                              <span
                                class=${`m3-badge ${item.zona === 'compatible' ? 'ok' : item.zona === 'no_concluyente' ? 'warn' : 'error'}`}
                              >
                                ${
                                  item.zona === 'compatible'
                                    ? iconoCheck()
                                    : item.zona === 'no_concluyente'
                                      ? iconoAdvertencia()
                                      : iconoError()
                                }
                                ${etiquetaZonaInterpretacion(item.zona)}
                              </span>
                            `
                          : html`<span class="m3-badge tonal">Diseño</span>`
                      }
                    </div>
                    <div class="valor m3-num">${item.valorPrincipal}</div>
                    <p class="m3-body">${item.datosEntrada}</p>
                    <p class="m3-body">${item.conclusion}</p>
                    <div class="pie-item">
                      <span class="m3-body">
                        ${new Date(item.fechaIso).toLocaleTimeString('es-AR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <button
                        type="button"
                        class="m3-btn m3-btn-text"
                        @click=${() => void vm.informeVm.eliminarEntrada(item.id)}
                      >
                        Quitar
                      </button>
                    </div>
                  </article>
                `,
              )
        }
      </div>
    `;
  }
}

if (!customElements.get('ieba-vista-informe')) {
  customElements.define('ieba-vista-informe', IebaVistaInforme);
}
