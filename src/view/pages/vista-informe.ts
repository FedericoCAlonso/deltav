import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { etiquetaZonaInterpretacion } from '../../model/core/tipos.js';
import {
  etiquetaTipoEntradaInforme,
  PERFIL_PROFESIONAL_INICIAL,
  type FormatoSalidaInforme,
} from '../../model/modulos/informe/generador-informe.js';
import type {
  ManoDominante,
  PerfilProfesionalInforme,
} from '../../model/repositorios/interfaces.js';
import type { AppViewModel } from '../../viewmodel/app-vm.js';
import type { EstadoInformeVm } from '../../viewmodel/informe-vm.js';
import { iconoAdvertencia, iconoCheck, iconoCopiar, iconoError } from '../components/iconos.js';
import { renderTextoElectrico } from '../components/notacion-electrica.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Pantalla 4: Cuaderno de Obra / Informe profesional multi-obra.
 * - Gestiona múltiples obras offline sin borrar las anteriores.
 * - Adjunta trazabilidad automática (norma, instrumento activo y estado de tablas AEA 90364).
 * - Genera 3 salidas listas en 1 toque: WhatsApp (cliente), Técnico/PDF (`window.print()`)
 *   y Borrador estilo Res. SRT 900/15 + exportación CSV para Excel (`es-AR`).
 */
export class IebaVistaInforme extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    appVm: { attribute: false },
    mano: { type: String },
    estado: { state: true },
    perfil: { state: true },
  };

  /** Estilos Material 3 limpios con hoja de estilos dedicada para impresión PDF offline. */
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

      .encabezado-impresion {
        display: none;
      }

      .chips-fila {
        display: flex;
        gap: var(--ieba-touch-gap);
        overflow-x: auto;
        padding-bottom: 2px;
      }

      .chip {
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        min-height: var(--ieba-touch-min);
        padding: 0 14px;
        border-radius: var(--md-sys-shape-small);
        border: 1px solid var(--md-sys-color-outline-variant);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface-variant);
        font-size: var(--md-sys-typescale-label-large-size);
        font-weight: 600;
        cursor: pointer;
        touch-action: manipulation;
      }

      .chip.activo {
        background: var(--md-sys-color-secondary-container);
        color: var(--md-sys-color-on-secondary-container);
        border-color: transparent;
      }

      .fila-obra {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 8px;
        align-items: end;
      }

      details.bloque-perfil {
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface);
        border: 1px solid var(--md-sys-color-outline-variant);
        padding: 2px 12px;
      }

      details.bloque-perfil summary {
        display: flex;
        align-items: center;
        min-height: var(--ieba-touch-min);
        font-size: var(--md-sys-typescale-label-large-size);
        font-weight: 600;
        color: var(--md-sys-color-primary);
        cursor: pointer;
        list-style: none;
      }

      .cuerpo-perfil {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 6px 0 12px;
      }

      .grilla-2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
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
        break-inside: avoid;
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

      .trazabilidad {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        font-size: var(--md-sys-typescale-label-medium-size);
        color: var(--md-sys-color-on-surface-variant);
      }

      .chip-meta {
        padding: 2px 8px;
        border-radius: var(--md-sys-shape-small);
        background: var(--md-sys-color-surface-container);
      }

      .aviso-item {
        padding: 6px 10px;
        border-radius: var(--md-sys-shape-small);
        background: var(--md-sys-color-warning-container);
        color: var(--md-sys-color-on-warning-container);
        font-size: var(--md-sys-typescale-body-small-size);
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

      @media print {
        .solo-pantalla {
          display: none !important;
        }

        .encabezado-impresion {
          display: flex;
          flex-direction: column;
          gap: 4px;
          padding-bottom: 10px;
          border-bottom: 2px solid #000000;
          margin-bottom: 10px;
        }

        .encabezado-impresion h2 {
          margin: 0;
          font-size: 15pt;
        }

        .item-informe {
          box-shadow: none;
          border: 1px solid #888888;
          background: #ffffff;
          color: #000000;
        }

        .valor {
          color: #000000;
        }
      }
    `,
  ];

  /** Referencia al ViewModel raíz. */
  declare appVm: AppViewModel | null;
  /** Preferencia de mano. */
  declare mano: ManoDominante;
  /** Estado reactivo del informe. */
  declare estado: EstadoInformeVm | null;
  /** Perfil persistente del profesional y la calibración. */
  declare perfil: PerfilProfesionalInforme;

  private cancelarSubInforme: (() => void) | null = null;
  private cancelarSubApp: (() => void) | null = null;

  /** Inicializa propiedades por defecto. */
  constructor() {
    super();
    this.appVm = null;
    this.mano = 'derecha';
    this.estado = null;
    this.perfil = PERFIL_PROFESIONAL_INICIAL;
  }

  /** Suscribe la vista al InformeViewModel y al perfil profesional en AppViewModel. */
  protected override willUpdate(cambiadas: Map<string, unknown>): void {
    if (cambiadas.has('appVm')) {
      this.cancelarSubInforme?.();
      this.cancelarSubApp?.();
      this.cancelarSubInforme = null;
      this.cancelarSubApp = null;
      if (this.appVm) {
        this.estado = this.appVm.informeVm.estado.obtener();
        this.perfil =
          this.appVm.estado.obtener().ajustes.perfilProfesional ?? PERFIL_PROFESIONAL_INICIAL;
        this.cancelarSubInforme = this.appVm.informeVm.estado.suscribir((nuevo) => {
          this.estado = nuevo;
        });
        this.cancelarSubApp = this.appVm.estado.suscribir((appEst) => {
          this.perfil = appEst.ajustes.perfilProfesional ?? PERFIL_PROFESIONAL_INICIAL;
        });
      }
    }
  }

  /** Limpia suscripciones al desmontar. */
  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.cancelarSubInforme?.();
    this.cancelarSubApp?.();
  }

  /** Copia el informe en el formato activo al portapapeles con degradación segura a descarga. */
  private async copiarResumen(vm: AppViewModel): Promise<void> {
    const texto = vm.informeVm.generarTextoInforme();
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(texto);
        vm.mostrarSnackbar('Informe copiado al portapapeles.');
        return;
      }
    } catch {
      // Degradación a descarga de texto plano si el portapapeles no está disponible
    }
    const enlace = document.createElement('a');
    enlace.href = `data:text/plain;charset=utf-8,${encodeURIComponent(texto)}`;
    enlace.download = `informe-ieba-${new Date().toISOString().slice(0, 10)}.txt`;
    enlace.click();
    vm.mostrarSnackbar('Informe descargado como archivo de texto.');
  }

  /** Descarga la planilla CSV compatible con Excel (es-AR) sin usar `blob:` (CSP estricto). */
  private descargarCsv(vm: AppViewModel): void {
    const csv = vm.informeVm.generarCsv();
    const enlace = document.createElement('a');
    enlace.href = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;
    enlace.download = `informe-ieba-${new Date().toISOString().slice(0, 10)}.csv`;
    enlace.click();
    vm.mostrarSnackbar('Archivo CSV exportado para Excel.');
  }

  /** Abre el diálogo de impresión del navegador para guardar PDF 100 % offline. */
  private imprimirPdf(): void {
    window.print();
  }

  /** Crea una nueva obra con fecha/hora para empezar un relevamiento separado. */
  private iniciarNuevaObra(vm: AppViewModel): void {
    const hoy = new Date().toLocaleDateString('es-AR');
    const cantidad = vm.informeVm.estado.obtener().obrasDisponibles.length + 1;
    vm.informeVm.crearNuevaObra(`Obra ${cantidad} — ${hoy}`);
  }

  /** Renderiza el cuaderno multi-obra y sus salidas profesionales. */
  override render(): TemplateResult {
    const est = this.estado;
    const vm = this.appVm;
    if (!est || !vm) return html`<div class="contenedor"></div>`;

    const formatos: readonly { readonly id: FormatoSalidaInforme; readonly label: string }[] = [
      { id: 'cliente_whatsapp', label: 'WhatsApp' },
      { id: 'tecnico_completo', label: 'Técnico / PDF' },
      { id: 'borrador_srt900', label: 'SRT 900/15' },
    ];

    return html`
      <div class="contenedor">
        <!-- ENCABEZADO SOLO PARA IMPRESIÓN PDF OFFLINE -->
        <header class="encabezado-impresion">
          <h2>
            Informe Técnico Eléctrico — ${est.verTodasLasObras ? 'Todas las obras' : est.nombreObra}
          </h2>
          <div>
            Fecha: ${new Date().toLocaleDateString('es-AR')} · Esquema:
            ${this.perfil.esquemaConexion}
            ${this.perfil.direccionObra ? ` · Dirección: ${this.perfil.direccionObra}` : ''}
          </div>
          ${
            this.perfil.nombreProfesional || this.perfil.matricula
              ? html`
                  <div>
                    Profesional: ${this.perfil.nombreProfesional || '—'}
                    ${this.perfil.matricula ? ` (Mat. ${this.perfil.matricula})` : ''}
                  </div>
                `
              : null
          }
          ${
            this.perfil.instrumentalYCalibracion
              ? html`<div>Instrumental / Calibración: ${this.perfil.instrumentalYCalibracion}</div>`
              : null
          }
          <div>Tablas AEA 90364: ${est.resumenTablasAea}</div>
        </header>

        <!-- CONTROLES DE OBRA Y EXPORTACIÓN (OCULTOS AL IMPRIMIR) -->
        <section class="m3-card solo-pantalla" aria-label="Gestión de obra y salidas de informe">
          <p class="guia-modo">
            Acá se juntan todas las pruebas donde tocaste «Guardar». Elegí el formato y copiá para
            WhatsApp, imprimí PDF sin internet o bajá Excel (CSV).
          </p>
          ${
            est.obrasDisponibles.length > 1
              ? html`
                  <div class="chips-fila" role="group" aria-label="Obras guardadas">
                    ${est.obrasDisponibles.map((obra) => {
                      const activa = !est.verTodasLasObras && obra === est.nombreObra;
                      return html`
                        <button
                          type="button"
                          class=${`chip ${activa ? 'activo' : ''}`}
                          aria-pressed=${activa ? 'true' : 'false'}
                          @click=${() => vm.informeVm.seleccionarObra(obra)}
                        >
                          ${activa ? iconoCheck() : null} ${obra}
                        </button>
                      `;
                    })}
                    <button
                      type="button"
                      class=${`chip ${est.verTodasLasObras ? 'activo' : ''}`}
                      aria-pressed=${est.verTodasLasObras ? 'true' : 'false'}
                      @click=${() => vm.informeVm.alternarVerTodasLasObras(!est.verTodasLasObras)}
                    >
                      Todas (${est.totalEntradasTodasObras})
                    </button>
                  </div>
                `
              : null
          }

          <div class="fila-obra">
            <div class="m3-field-group">
              <label class="m3-field-label" for="nombre-obra-inf">Obra / cliente activo</label>
              <input
                id="nombre-obra-inf"
                class="m3-input"
                type="text"
                .value=${est.nombreObra}
                @input=${(ev: Event) =>
                  vm.informeVm.cambiarNombreObra((ev.target as HTMLInputElement).value)}
              />
            </div>
            <button
              type="button"
              class="m3-btn m3-btn-outlined"
              @click=${() => this.iniciarNuevaObra(vm)}
            >
              + Nueva obra
            </button>
          </div>

          <div class="m3-segmented" role="group" aria-label="Formato de salida del informe">
            ${formatos.map(
              (f) => html`
                <button
                  type="button"
                  aria-pressed=${est.formatoSalida === f.id ? 'true' : 'false'}
                  @click=${() => vm.informeVm.cambiarFormatoSalida(f.id)}
                >
                  ${est.formatoSalida === f.id ? iconoCheck() : null} ${f.label}
                </button>
              `,
            )}
          </div>

          <div class=${`fila-acciones ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
            <button
              type="button"
              class="m3-btn m3-btn-lg m3-btn-filled btn-grow"
              @click=${() => void this.copiarResumen(vm)}
            >
              ${iconoCopiar()} Copiar (${est.entradas.length})
            </button>
            <button type="button" class="m3-btn m3-btn-tonal" @click=${() => this.imprimirPdf()}>
              PDF / Imprimir
            </button>
            <button
              type="button"
              class="m3-btn m3-btn-outlined"
              @click=${() => this.descargarCsv(vm)}
            >
              CSV
            </button>
          </div>

          <details class="bloque-perfil">
            <summary>Datos del profesional, esquema y calibración (para PDF / SRT 900)</summary>
            <div class="cuerpo-perfil">
              <div class="grilla-2">
                <div class="m3-field-group">
                  <label class="m3-field-label" for="prof-nombre">Profesional / Firma</label>
                  <input
                    id="prof-nombre"
                    class="m3-input"
                    type="text"
                    .value=${this.perfil.nombreProfesional}
                    @input=${(ev: Event) =>
                      void vm.actualizarPerfilProfesional({
                        nombreProfesional: (ev.target as HTMLInputElement).value,
                      })}
                  />
                </div>
                <div class="m3-field-group">
                  <label class="m3-field-label" for="prof-matricula">Matrícula</label>
                  <input
                    id="prof-matricula"
                    class="m3-input"
                    type="text"
                    .value=${this.perfil.matricula}
                    @input=${(ev: Event) =>
                      void vm.actualizarPerfilProfesional({
                        matricula: (ev.target as HTMLInputElement).value,
                      })}
                  />
                </div>
              </div>

              <div class="m3-segmented" role="group" aria-label="Esquema de conexión a tierra">
                <button
                  type="button"
                  aria-pressed=${this.perfil.esquemaConexion === 'TT' ? 'true' : 'false'}
                  @click=${() => void vm.actualizarPerfilProfesional({ esquemaConexion: 'TT' })}
                >
                  Esquema TT
                </button>
                <button
                  type="button"
                  aria-pressed=${this.perfil.esquemaConexion === 'TN-S' ? 'true' : 'false'}
                  @click=${() => void vm.actualizarPerfilProfesional({ esquemaConexion: 'TN-S' })}
                >
                  Esquema TN-S
                </button>
              </div>

              <div class="m3-field-group">
                <label class="m3-field-label" for="prof-dir">Dirección de la obra</label>
                <input
                  id="prof-dir"
                  class="m3-input"
                  type="text"
                  .value=${this.perfil.direccionObra}
                  @input=${(ev: Event) =>
                    void vm.actualizarPerfilProfesional({
                      direccionObra: (ev.target as HTMLInputElement).value,
                    })}
                />
              </div>

              <div class="m3-field-group">
                <label class="m3-field-label" for="prof-calib"
                  >Instrumental y fecha/N° de certificado de calibración</label
                >
                <input
                  id="prof-calib"
                  class="m3-input"
                  type="text"
                  .value=${this.perfil.instrumentalYCalibracion}
                  @input=${(ev: Event) =>
                    void vm.actualizarPerfilProfesional({
                      instrumentalYCalibracion: (ev.target as HTMLInputElement).value,
                    })}
                />
              </div>
              <p class="m3-body">Estado actual de tablas AEA 90364: ${est.resumenTablasAea}.</p>
            </div>
          </details>
        </section>

        ${
          est.entradas.length === 0
            ? html`
                <section class="m3-card-outlined solo-pantalla">
                  <h2 class="m3-title-medium">Todavía no guardaste mediciones en esta obra</h2>
                  <p class="m3-body">
                    Desde <strong>Caída ΔV</strong>, <strong>Lazo Ω</strong>,
                    <strong>Fuga / ID</strong> o <strong>Tablero</strong> tocá «Guardar» para ir
                    armando el listado con trazabilidad automática de norma e instrumento.
                  </p>
                </section>
              `
            : est.entradas.map(
                (item) => html`
                  <article class="item-informe">
                    <div class="cabecera">
                      <h3 class="m3-title-medium">
                        ${item.sector}
                        ${est.verTodasLasObras ? html`<small>(${item.obra})</small>` : null}
                      </h3>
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
                    <div class="valor m3-num">${renderTextoElectrico(item.valorPrincipal)}</div>
                    <p class="m3-body">${renderTextoElectrico(item.datosEntrada)}</p>
                    <p class="m3-body">${renderTextoElectrico(item.conclusion)}</p>
                    <div class="trazabilidad">
                      <span class="chip-meta">${etiquetaTipoEntradaInforme(item.tipo)}</span>
                      ${
                        item.normaReferencia
                          ? html`<span class="chip-meta">${item.normaReferencia}</span>`
                          : null
                      }
                      ${
                        item.instrumentoUsado
                          ? html`<span class="chip-meta">${item.instrumentoUsado}</span>`
                          : null
                      }
                    </div>
                    ${
                      item.advertenciasCampo && item.advertenciasCampo.length > 0
                        ? html`
                            <div class="aviso-item">
                              ${renderTextoElectrico(item.advertenciasCampo[0] ?? '')}
                            </div>
                          `
                        : null
                    }
                    <div class="pie-item">
                      <span class="m3-body">
                        ${new Date(item.fechaIso).toLocaleTimeString('es-AR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <button
                        type="button"
                        class="m3-btn m3-btn-text solo-pantalla"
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
