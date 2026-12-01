import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { formatearNumeroAr, formatearRangoIntervaloAr } from '../../model/core/formato.js';
import type { EntradaTransparencia } from '../../model/core/tipos.js';
import type { ParametrosCircuito } from '../../model/modulos/lazo-caida/circuito.js';
import type { ManoDominante } from '../../model/repositorios/interfaces.js';
import type { AppViewModel } from '../../viewmodel/app-vm.js';
import type { EstadoCircuitoVm } from '../../viewmodel/circuito-vm.js';
import '../components/chips-seccion.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Identificador de campo numérico editable mediante el teclado anclado inferior.
 */
interface SolicitudTeclado {
  readonly etiqueta: string;
  readonly unidad: string;
  readonly valorInicial: string;
  readonly permitirNegativo?: boolean;
  readonly alConfirmar: (valor: number) => void;
}

/**
 * Vista declarativa de configuración del circuito y cálculo esperado de lazo y caída de tensión.
 * Sigue distribución de alcance del pulgar: resultados e intervalos arriba; controles y acciones abajo.
 */
export class IebaVistaCircuito extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    appVm: { attribute: false },
    mano: { type: String },
    estadoCircuito: { state: true },
    hojaSesionesAbierta: { state: true },
  };

  /** Estilos Material 3 responsivos y legibles bajo sol directo. */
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
        padding-bottom: 24px;
      }

      .panel-resultados {
        padding: 16px;
        border-radius: var(--md-sys-shape-large);
        background: var(--md-sys-color-primary-container);
        color: var(--md-sys-color-on-primary-container);
        border: 2px solid var(--md-sys-color-primary);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .grilla-kpi {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 10px;
      }

      .kpi {
        padding: 10px 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
        border: 1px solid var(--md-sys-color-outline-variant);
      }

      .kpi-etiqueta {
        display: block;
        font-size: 0.78rem;
        font-weight: 700;
        color: var(--md-sys-color-on-surface-variant);
      }

      .kpi-valor {
        display: block;
        margin-top: 2px;
        font-family: var(--md-sys-typescale-mono);
        font-size: 1.05rem;
        font-weight: 800;
      }

      .sub {
        display: block;
        font-size: 0.8rem;
        color: var(--md-sys-color-on-surface-variant);
        margin-top: 2px;
      }

      .aviso {
        padding: 10px 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-warn-container);
        color: var(--md-sys-color-on-warn-container);
        border: 1px solid var(--md-sys-color-warn);
        font-size: 0.88rem;
        font-weight: 600;
      }

      .error {
        padding: 10px 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-error-container);
        color: var(--md-sys-color-on-error-container);
        border: 1px solid var(--md-sys-color-error);
        font-size: 0.9rem;
        font-weight: 700;
      }

      .tarjeta {
        padding: 14px;
        border-radius: var(--md-sys-shape-large);
        background: var(--md-sys-color-surface-container-low);
        border: 1px solid var(--md-sys-color-outline-variant);
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      h2,
      h3 {
        margin: 0;
        font-size: 1rem;
      }

      .segmentado {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: var(--ieba-touch-gap);
      }

      .grilla-campos {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
        gap: var(--ieba-touch-gap);
      }

      button {
        font-family: var(--md-sys-typescale-font);
        min-height: var(--ieba-touch-min);
        padding: 8px 12px;
        border-radius: var(--md-sys-shape-medium);
        border: 1px solid var(--md-sys-color-outline);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
        font-weight: 700;
        font-size: 0.92rem;
        cursor: pointer;
        touch-action: manipulation;
      }

      button.activo {
        background: var(--md-sys-color-primary);
        color: var(--md-sys-color-on-primary);
        border-color: var(--md-sys-color-primary);
      }

      .btn-campo {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        justify-content: center;
        min-height: var(--ieba-touch-primary);
        text-align: left;
      }

      .btn-campo small {
        font-size: 0.76rem;
        color: var(--md-sys-color-on-surface-variant);
        font-weight: 600;
      }

      .btn-campo span {
        font-family: var(--md-sys-typescale-mono);
        font-size: 1.05rem;
      }

      .fila-acciones {
        display: flex;
        gap: var(--ieba-touch-gap);
        flex-wrap: wrap;
      }

      .fila-acciones.zurda {
        flex-direction: row-reverse;
      }

      .btn-primario {
        flex: 2;
        min-height: var(--ieba-touch-primary);
        background: var(--md-sys-color-primary);
        color: var(--md-sys-color-on-primary);
        border-color: var(--md-sys-color-primary);
        font-size: 1rem;
      }

      .btn-secundario {
        flex: 1;
        min-height: var(--ieba-touch-primary);
        background: var(--md-sys-color-secondary-container);
        color: var(--md-sys-color-on-secondary-container);
      }

      input[type='text'] {
        width: 100%;
        min-height: var(--ieba-touch-min);
        padding: 8px 12px;
        border-radius: var(--md-sys-shape-medium);
        border: 1px solid var(--md-sys-color-outline);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
        font-size: 1rem;
      }

      .item-sesion {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        padding: 10px;
        border-radius: var(--md-sys-shape-medium);
        border: 1px solid var(--md-sys-color-outline-variant);
        margin-bottom: 8px;
      }
    `,
  ];

  /** Referencia al ViewModel raíz. */
  declare appVm: AppViewModel | null;
  /** Preferencia de mano para espejar acciones. */
  declare mano: ManoDominante;
  /** Instantánea reactiva del ViewModel de circuito. */
  declare estadoCircuito: EstadoCircuitoVm | null;
  /** Controla la hoja inferior de sesiones guardadas. */
  declare hojaSesionesAbierta: boolean;

  /** Cancelador de suscripción al ViewModel. */
  private cancelarSuscripcion: (() => void) | null = null;

  /** Inicializa propiedades por defecto. */
  constructor() {
    super();
    this.appVm = null;
    this.mano = 'derecha';
    this.estadoCircuito = null;
    this.hojaSesionesAbierta = false;
  }

  /** Suscribe la vista al ViewModel de circuito cuando se recibe la referencia. */
  protected override willUpdate(cambiadas: Map<string, unknown>): void {
    if (cambiadas.has('appVm')) {
      this.cancelarSuscripcion?.();
      this.cancelarSuscripcion = null;
      if (this.appVm) {
        this.estadoCircuito = this.appVm.circuitoVm.estado.obtener();
        this.cancelarSuscripcion = this.appVm.circuitoVm.estado.suscribir((nuevo) => {
          this.estadoCircuito = nuevo;
        });
      }
    }
  }

  /** Cancela la suscripción al desmontarse del DOM. */
  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.cancelarSuscripcion?.();
    this.cancelarSuscripcion = null;
  }

  /** Solicita al shell abrir el teclado numérico inferior para un campo concreto. */
  private abrirTeclado(solicitud: SolicitudTeclado): void {
    this.dispatchEvent(
      new CustomEvent<SolicitudTeclado>('abrir-teclado', {
        detail: solicitud,
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Solicita al shell mostrar el panel de transparencia con las fórmulas del circuito. */
  private verTransparencia(entradas: readonly EntradaTransparencia[]): void {
    this.dispatchEvent(
      new CustomEvent<{ entradas: readonly EntradaTransparencia[] }>('ver-transparencia', {
        detail: { entradas },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Actualiza un campo numérico del circuito a través del ViewModel. */
  private editarCampo(
    etiqueta: string,
    unidad: string,
    actual: number,
    clave: keyof ParametrosCircuito,
    permitirNegativo = false,
  ): void {
    this.abrirTeclado({
      etiqueta,
      unidad,
      valorInicial: actual.toString().replace('.', ','),
      permitirNegativo,
      alConfirmar: (valor) => {
        this.appVm?.circuitoVm.actualizar({ [clave]: valor } as Partial<ParametrosCircuito>);
      },
    });
  }

  /** Renderiza resultados esperados arriba y controles en zona de pulgar abajo. */
  override render(): TemplateResult {
    const est = this.estadoCircuito;
    const vm = this.appVm;
    if (!est || !vm) {
      return html`<div class="contenedor">Cargando circuito…</div>`;
    }

    const p = est.parametros;
    const res = est.resultado;
    const sesiones = vm.estado.obtener().sesiones;

    return html`
      <div class="contenedor">
        <!-- ZONA SUPERIOR: RESULTADOS Y LECTURAS ESPERADAS -->
        <section class="panel-resultados" aria-label="Resultados esperados del circuito">
          <h2>Esperado según circuito</h2>
          ${
            est.errores.length > 0
              ? est.errores.map((e) => html`<div class="error" role="alert">${e}</div>`)
              : null
          }
          ${
            res
              ? html`
                  <div class="grilla-kpi">
                    <div class="kpi">
                      <span class="kpi-etiqueta">Caída de tensión (con temp.)</span>
                      <span class="kpi-valor">
                        ${formatearRangoIntervaloAr(res.conCorreccionTemperatura.caidaTensionV, 'V')}
                      </span>
                      <span class="sub">
                        ${formatearRangoIntervaloAr(res.conCorreccionTemperatura.caidaTensionPorcentaje, '%')}
                        · sin temp.:
                        ${formatearRangoIntervaloAr(res.sinCorreccionTemperatura.caidaTensionV, 'V')}
                        (${formatearRangoIntervaloAr(res.sinCorreccionTemperatura.caidaTensionPorcentaje, '%')})
                      </span>
                    </div>

                    <div class="kpi">
                      <span class="kpi-etiqueta">
                        ${p.sistema === 'monofasico' ? 'Lazo Línea y Neutro' : 'Lazo Línea-Línea / L-N'}
                      </span>
                      <span class="kpi-valor">
                        ${formatearRangoIntervaloAr(res.conCorreccionTemperatura.lazoFaseNeutroOhm, 'Ω')}
                      </span>
                      <span class="sub">
                        Sin temp.:
                        ${formatearRangoIntervaloAr(res.sinCorreccionTemperatura.lazoFaseNeutroOhm, 'Ω')}
                      </span>
                    </div>

                    <div class="kpi">
                      <span class="kpi-etiqueta">Lazo Fase y Tierra</span>
                      <span class="kpi-valor">
                        ${formatearRangoIntervaloAr(res.conCorreccionTemperatura.lazoFaseTierraOhm, 'Ω')}
                      </span>
                      <span class="sub">
                        Neutro y Tierra:
                        ${formatearRangoIntervaloAr(res.conCorreccionTemperatura.lazoNeutroTierraOhm, 'Ω')}
                      </span>
                    </div>

                    <div class="kpi">
                      <span class="kpi-etiqueta">Por conductor (con temp.)</span>
                      <span class="sub">
                        Fase:
                        ${formatearRangoIntervaloAr(res.conCorreccionTemperatura.porConductor.fase, 'Ω')}
                      </span>
                      <span class="sub">
                        Neutro:
                        ${formatearRangoIntervaloAr(res.conCorreccionTemperatura.porConductor.neutro, 'Ω')}
                      </span>
                      <span class="sub">
                        Tierra:
                        ${formatearRangoIntervaloAr(res.conCorreccionTemperatura.porConductor.tierra, 'Ω')}
                      </span>
                    </div>
                  </div>

                  ${res.avisos.map((aviso) => html`<div class="aviso">${aviso}</div>`)}

                  <div class=${`fila-acciones ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
                    <button
                      type="button"
                      class="btn-secundario"
                      @click=${() => this.verTransparencia(res.transparencia)}
                    >
                      Fórmulas y supuestos
                    </button>
                    <button
                      type="button"
                      class="btn-secundario"
                      @click=${() => {
                        this.hojaSesionesAbierta = true;
                      }}
                    >
                      Sesiones (${sesiones.length})
                    </button>
                  </div>
                `
              : null
          }
        </section>

        <!-- ZONA MEDIA/INFERIOR: ENTRADAS DE CIRCUITO -->
        <section class="tarjeta" aria-label="Sistema, material y secciones independientes">
          <h3>Circuito y secciones independientes</h3>

          <label>
            <span class="kpi-etiqueta">Nombre de obra / circuito</span>
            <input
              type="text"
              .value=${est.nombreSesion}
              @input=${(ev: Event) => {
                const input = ev.target as HTMLInputElement;
                vm.circuitoVm.cambiarNombreSesion(input.value);
              }}
              aria-label="Nombre de obra o circuito"
            />
          </label>

          <div class="segmentado" role="group" aria-label="Sistema eléctrico">
            <button
              type="button"
              class=${p.sistema === 'monofasico' ? 'activo' : ''}
              aria-pressed=${p.sistema === 'monofasico' ? 'true' : 'false'}
              @click=${() => vm.circuitoVm.cambiarSistema('monofasico')}
            >
              Monofásico
            </button>
            <button
              type="button"
              class=${p.sistema === 'trifasico' ? 'activo' : ''}
              aria-pressed=${p.sistema === 'trifasico' ? 'true' : 'false'}
              @click=${() => vm.circuitoVm.cambiarSistema('trifasico')}
            >
              Trifásico
            </button>
          </div>

          <div class="segmentado" role="group" aria-label="Material conductor">
            <button
              type="button"
              class=${p.material === 'cobre' ? 'activo' : ''}
              aria-pressed=${p.material === 'cobre' ? 'true' : 'false'}
              @click=${() => vm.circuitoVm.cambiarMaterial('cobre')}
            >
              Cobre (Cu)
            </button>
            <button
              type="button"
              class=${p.material === 'aluminio' ? 'activo' : ''}
              aria-pressed=${p.material === 'aluminio' ? 'true' : 'false'}
              @click=${() => vm.circuitoVm.cambiarMaterial('aluminio')}
            >
              Aluminio (Al)
            </button>
          </div>

          <ieba-chips-seccion
            etiqueta="Sección de Fase"
            .valorActual=${p.seccionFaseMm2}
            @seleccionar=${(ev: CustomEvent<{ valor: number }>) =>
              vm.circuitoVm.establecerSeccionFase(ev.detail.valor)}
            @personalizar=${() =>
              this.editarCampo('Sección de Fase', 'mm²', p.seccionFaseMm2, 'seccionFaseMm2')}
          ></ieba-chips-seccion>

          <ieba-chips-seccion
            etiqueta="Sección de Neutro"
            .valorActual=${p.seccionNeutroMm2}
            @seleccionar=${(ev: CustomEvent<{ valor: number }>) =>
              vm.circuitoVm.establecerSeccionNeutro(ev.detail.valor)}
            @personalizar=${() =>
              this.editarCampo('Sección de Neutro', 'mm²', p.seccionNeutroMm2, 'seccionNeutroMm2')}
          ></ieba-chips-seccion>

          <ieba-chips-seccion
            etiqueta="Sección de Tierra (PE)"
            .valorActual=${p.seccionTierraMm2}
            @seleccionar=${(ev: CustomEvent<{ valor: number }>) =>
              vm.circuitoVm.establecerSeccionTierra(ev.detail.valor)}
            @personalizar=${() =>
              this.editarCampo(
                'Sección de Tierra (PE)',
                'mm²',
                p.seccionTierraMm2,
                'seccionTierraMm2',
              )}
          ></ieba-chips-seccion>
        </section>

        <!-- ZONA DE PULGAR: RANGOS Y ACCIONES PRIMARIAS -->
        <section class="tarjeta" aria-label="Rango de largo, temperatura y carga">
          <h3>Largo (rango), temperatura y carga</h3>
          <div class="grilla-campos">
            <button
              type="button"
              class="btn-campo"
              @click=${() => this.editarCampo('Largo mínimo', 'm', p.largoMinM, 'largoMinM')}
            >
              <small>Largo mínimo</small>
              <span>${formatearNumeroAr(p.largoMinM, 1)} m</span>
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() => this.editarCampo('Largo máximo', 'm', p.largoMaxM, 'largoMaxM')}
            >
              <small>Largo máximo</small>
              <span>${formatearNumeroAr(p.largoMaxM, 1)} m</span>
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.editarCampo(
                  'Temperatura mínima',
                  '°C',
                  p.temperaturaMinC,
                  'temperaturaMinC',
                  true,
                )}
            >
              <small>Temp. ambiente mín.</small>
              <span>${formatearNumeroAr(p.temperaturaMinC, 1)} °C</span>
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.editarCampo(
                  'Temperatura máxima',
                  '°C',
                  p.temperaturaMaxC,
                  'temperaturaMaxC',
                  true,
                )}
            >
              <small>Temp. ambiente máx.</small>
              <span>${formatearNumeroAr(p.temperaturaMaxC, 1)} °C</span>
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() => this.editarCampo('Corriente de carga', 'A', p.corrienteA, 'corrienteA')}
            >
              <small>Corriente (I)</small>
              <span>${formatearNumeroAr(p.corrienteA, 1)} A</span>
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.editarCampo('Tensión nominal', 'V', p.tensionNominalV, 'tensionNominalV')}
            >
              <small>Tensión nominal</small>
              <span>${formatearNumeroAr(p.tensionNominalV, 0)} V</span>
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() => this.editarCampo('Factor de potencia cos(φ)', '', p.cosPhi, 'cosPhi')}
            >
              <small>cos(φ)</small>
              <span>${formatearNumeroAr(p.cosPhi, 2)}</span>
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.editarCampo(
                  'Tolerancia de sección',
                  '%',
                  p.toleranciaSeccionPorcentaje,
                  'toleranciaSeccionPorcentaje',
                )}
            >
              <small>Incertidumbre sección</small>
              <span>±${formatearNumeroAr(p.toleranciaSeccionPorcentaje, 1)} %</span>
            </button>
          </div>

          <div class=${`fila-acciones ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
            <button
              type="button"
              class="btn-secundario"
              @click=${() => {
                void vm.guardarSesionActual();
              }}
            >
              Guardar sesión
            </button>
            <button
              type="button"
              class="btn-primario"
              @click=${() => {
                void vm.navegar('medicion');
              }}
            >
              Ir a medir lazo →
            </button>
          </div>
        </section>

        <ieba-hoja-inferior
          .abierta=${this.hojaSesionesAbierta}
          titulo="Sesiones guardadas offline"
          @cerrar=${() => {
            this.hojaSesionesAbierta = false;
          }}
        >
          ${
            sesiones.length === 0
              ? html`<p>
                  Todavía no guardaste ninguna sesión. Usá «Guardar sesión» para archivar el
                  circuito actual.
                </p>`
              : sesiones.map(
                  (s) => html`
                    <div class="item-sesion">
                      <div>
                        <strong>${s.nombre}</strong>
                        <div class="sub">
                          ${s.circuito.sistema === 'monofasico' ? 'Monofásico' : 'Trifásico'} ·
                          ${formatearNumeroAr(s.circuito.seccionFaseMm2, 1)} mm²
                        </div>
                      </div>
                      <div class="fila-acciones">
                        <button
                          type="button"
                          @click=${() => {
                            void vm.cargarSesionGuardada(s.id);
                            this.hojaSesionesAbierta = false;
                          }}
                        >
                          Abrir
                        </button>
                        <button
                          type="button"
                          @click=${() => {
                            void vm.eliminarSesionGuardada(s.id);
                          }}
                        >
                          Borrar
                        </button>
                      </div>
                    </div>
                  `,
                )
          }
        </ieba-hoja-inferior>
      </div>
    `;
  }
}

if (!customElements.get('ieba-vista-circuito')) {
  customElements.define('ieba-vista-circuito', IebaVistaCircuito);
}
