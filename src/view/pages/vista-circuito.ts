import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { formatearNumeroAr, formatearRangoIntervaloAr } from '../../model/core/formato.js';
import type { EntradaTransparencia } from '../../model/core/tipos.js';
import type { ParametrosCircuito } from '../../model/modulos/lazo-caida/circuito.js';
import type { ManoDominante } from '../../model/repositorios/interfaces.js';
import type { AppViewModel } from '../../viewmodel/app-vm.js';
import type { EstadoCircuitoVm } from '../../viewmodel/circuito-vm.js';
import '../components/chips-seccion.js';
import { iconoAdvertencia, iconoCheck, iconoGuardar, iconoInfo } from '../components/iconos.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Solicitud para abrir el teclado numérico inferior.
 */
interface SolicitudTeclado {
  readonly etiqueta: string;
  readonly unidad: string;
  readonly valorInicial: string;
  readonly permitirNegativo?: boolean;
  readonly alConfirmar: (valor: number) => void;
}

/**
 * Pestaña activa del selector compacto de secciones independientes (Fase, Neutro o Tierra).
 */
type ConductorEditando = 'fase' | 'neutro' | 'tierra';

/**
 * Vista Material 3 de Circuito:
 * - Arriba: tarjeta elevada con lectura principal de ΔV y R de lazo (con/sin temperatura),
 *   fácil de leer de un vistazo sosteniendo el instrumento.
 * - Abajo (zona del pulgar): selector compacto de secciones independientes F/N/PE,
 *   rango de largo/temperatura/corriente en campos M3 y acción primaria de 56 dp.
 */
export class IebaVistaCircuito extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    appVm: { attribute: false },
    mano: { type: String },
    estadoCircuito: { state: true },
    conductorEditando: { state: true },
    mostrarSinTemp: { state: true },
    hojaSesionesAbierta: { state: true },
  };

  /** Estilos Material 3 limpios y compactos para operación con una mano. */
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
        padding-bottom: 16px;
      }

      /* Tarjeta Hero de resultados arriba */
      .hero {
        padding: 16px;
        border-radius: var(--md-sys-shape-large);
        background: var(--md-sys-color-surface-container-lowest);
        box-shadow: var(--md-sys-elevation-1);
        border: 1px solid var(--md-sys-color-outline-variant);
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .hero-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }

      .grilla-hero {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10px;
      }

      .metrica-principal {
        padding: 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-primary-container);
        color: var(--md-sys-color-on-primary-container);
      }

      .metrica-secundaria {
        padding: 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface-container);
        color: var(--md-sys-color-on-surface);
      }

      .metrica-etiqueta {
        display: block;
        font-size: var(--md-sys-typescale-label-medium-size);
        font-weight: 600;
        opacity: 0.85;
      }

      .metrica-valor {
        display: block;
        margin-top: 2px;
        font-size: 1.28rem;
        font-weight: 700;
        letter-spacing: -0.01em;
      }

      .metrica-sub {
        display: block;
        margin-top: 2px;
        font-size: 0.8rem;
        opacity: 0.85;
      }

      .tira-conductores {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 6px;
        padding: 10px 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface-container-low);
        font-size: 0.82rem;
      }

      .tira-conductores span {
        display: block;
        color: var(--md-sys-color-on-surface-variant);
        font-size: 0.74rem;
      }

      .tira-conductores strong {
        font-weight: 700;
      }

      .hero-acciones {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }

      /* Selector compacto de 3 conductores independientes */
      .selector-conductores {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
      }

      .tab-conductor {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        min-height: 54px;
        padding: 6px 8px;
        border-radius: var(--md-sys-shape-medium);
        border: 1px solid var(--md-sys-color-outline-variant);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
        cursor: pointer;
        touch-action: manipulation;
        transition:
          background-color var(--md-sys-motion-fast) var(--md-sys-motion-standard),
          border-color var(--md-sys-motion-fast) var(--md-sys-motion-standard);
      }

      .tab-conductor small {
        font-size: var(--md-sys-typescale-label-medium-size);
        color: var(--md-sys-color-on-surface-variant);
        font-weight: 600;
      }

      .tab-conductor strong {
        font-size: 0.96rem;
        font-weight: 700;
      }

      .tab-conductor.activo {
        background: var(--md-sys-color-primary-container);
        color: var(--md-sys-color-on-primary-container);
        border: 2px solid var(--md-sys-color-primary);
      }

      .tab-conductor.activo small {
        color: var(--md-sys-color-on-primary-container);
      }

      .tab-conductor.alerta {
        border-color: var(--md-sys-color-warn);
      }

      .grilla-campos {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: var(--ieba-touch-gap);
      }

      @media (min-width: 600px) {
        .grilla-campos {
          grid-template-columns: repeat(3, 1fr);
        }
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
        flex: 2;
      }

      .btn-sec {
        flex: 1;
      }

      details.mas-params {
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface);
        border: 1px solid var(--md-sys-color-outline-variant);
        padding: 4px 12px;
      }

      details.mas-params summary {
        display: flex;
        align-items: center;
        min-height: var(--ieba-touch-min);
        font-size: var(--md-sys-typescale-label-large-size);
        font-weight: 600;
        color: var(--md-sys-color-primary);
        cursor: pointer;
        list-style: none;
      }

      .contenido-mas {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 4px 0 12px;
      }

      .item-sesion {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        padding: 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface-container-lowest);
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
  /** Conductor cuya sección se está editando en el selector compacto de chips. */
  declare conductorEditando: ConductorEditando;
  /** Alterna el foco principal de la tarjeta hero entre con temperatura y 20 °C nominal. */
  declare mostrarSinTemp: boolean;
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
    this.conductorEditando = 'fase';
    this.mostrarSinTemp = false;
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

  /** Renderiza la vista Material 3 de circuito optimizada para una sola mano. */
  override render(): TemplateResult {
    const est = this.estadoCircuito;
    const vm = this.appVm;
    if (!est || !vm) {
      return html`<div class="contenedor"><p class="m3-body">Cargando circuito…</p></div>`;
    }

    const p = est.parametros;
    const res = est.resultado;
    const sesiones = vm.estado.obtener().sesiones;
    const bloque = res
      ? this.mostrarSinTemp
        ? res.sinCorreccionTemperatura
        : res.conCorreccionTemperatura
      : null;

    const etiquetaChipActiva =
      this.conductorEditando === 'fase'
        ? 'Sección de Fase'
        : this.conductorEditando === 'neutro'
          ? 'Sección de Neutro'
          : 'Sección de Tierra (PE)';
    const valorSeccionActiva =
      this.conductorEditando === 'fase'
        ? p.seccionFaseMm2
        : this.conductorEditando === 'neutro'
          ? p.seccionNeutroMm2
          : p.seccionTierraMm2;

    return html`
      <div class="contenedor">
        <!-- ZONA SUPERIOR: LECTURA HERO MATERIAL 3 -->
        <section class="hero" aria-label="Resultados esperados del circuito">
          <div class="hero-top">
            <h2 class="m3-title-medium">Esperado según circuito</h2>
            <div class="m3-segmented" role="group" aria-label="Régimen térmico mostrado">
              <button
                type="button"
                aria-pressed=${!this.mostrarSinTemp ? 'true' : 'false'}
                @click=${() => {
                  this.mostrarSinTemp = false;
                }}
              >
                ${!this.mostrarSinTemp ? iconoCheck() : null} Con temp.
              </button>
              <button
                type="button"
                aria-pressed=${this.mostrarSinTemp ? 'true' : 'false'}
                @click=${() => {
                  this.mostrarSinTemp = true;
                }}
              >
                ${this.mostrarSinTemp ? iconoCheck() : null} 20 °C
              </button>
            </div>
          </div>

          ${est.errores.map(
            (e) => html`<div class="m3-banner error" role="alert">${iconoAdvertencia()} ${e}</div>`,
          )}
          ${
            res && bloque
              ? html`
                  <div class="grilla-hero">
                    <div class="metrica-principal">
                      <span class="metrica-etiqueta">Caída de tensión (ΔV)</span>
                      <span class="metrica-valor m3-num">
                        ${formatearRangoIntervaloAr(bloque.caidaTensionV, 'V')}
                      </span>
                      <span class="metrica-sub m3-num">
                        ${formatearRangoIntervaloAr(bloque.caidaTensionPorcentaje, '%')}
                        ${
                          !this.mostrarSinTemp
                            ? `· 20 °C: ${formatearRangoIntervaloAr(res.sinCorreccionTemperatura.caidaTensionV, 'V')}`
                            : ''
                        }
                      </span>
                    </div>

                    <div class="metrica-secundaria">
                      <span class="metrica-etiqueta">
                        ${p.sistema === 'monofasico' ? 'Lazo Línea–Neutro' : 'Lazo L1–N (ida+vuelta)'}
                      </span>
                      <span class="metrica-valor m3-num">
                        ${formatearRangoIntervaloAr(bloque.lazoFaseNeutroOhm, 'Ω')}
                      </span>
                      <span class="metrica-sub m3-num">
                        F–PE: ${formatearRangoIntervaloAr(bloque.lazoFaseTierraOhm, 'Ω')}
                      </span>
                    </div>
                  </div>

                  <div class="tira-conductores m3-num">
                    <div>
                      <span>Fase (${formatearNumeroAr(p.seccionFaseMm2, 1)} mm²)</span>
                      <strong>${formatearRangoIntervaloAr(bloque.porConductor.fase, 'Ω')}</strong>
                    </div>
                    <div>
                      <span>Neutro (${formatearNumeroAr(p.seccionNeutroMm2, 1)} mm²)</span>
                      <strong>${formatearRangoIntervaloAr(bloque.porConductor.neutro, 'Ω')}</strong>
                    </div>
                    <div>
                      <span>Tierra (${formatearNumeroAr(p.seccionTierraMm2, 1)} mm²)</span>
                      <strong>${formatearRangoIntervaloAr(bloque.porConductor.tierra, 'Ω')}</strong>
                    </div>
                  </div>

                  ${
                    res.tierraMenorQueActivos
                      ? html`
                          <div class="m3-banner warn">
                            ${iconoAdvertencia()}
                            <span>${res.avisos[0]}</span>
                          </div>
                        `
                      : null
                  }

                  <div class="hero-acciones">
                    <button
                      type="button"
                      class="m3-btn m3-btn-text"
                      @click=${() => this.verTransparencia(res.transparencia)}
                    >
                      ${iconoInfo()} Fórmulas y supuestos
                    </button>
                    <button
                      type="button"
                      class="m3-btn m3-btn-tonal"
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

        <!-- SECCIONES INDEPENDIENTES + SISTEMA/MATERIAL -->
        <section class="m3-card" aria-label="Sistema, material y secciones independientes">
          <div class="m3-segmented" role="group" aria-label="Sistema eléctrico">
            <button
              type="button"
              aria-pressed=${p.sistema === 'monofasico' ? 'true' : 'false'}
              @click=${() => vm.circuitoVm.cambiarSistema('monofasico')}
            >
              ${p.sistema === 'monofasico' ? iconoCheck() : null} Monofásico
            </button>
            <button
              type="button"
              aria-pressed=${p.sistema === 'trifasico' ? 'true' : 'false'}
              @click=${() => vm.circuitoVm.cambiarSistema('trifasico')}
            >
              ${p.sistema === 'trifasico' ? iconoCheck() : null} Trifásico
            </button>
          </div>

          <div class="m3-segmented" role="group" aria-label="Material conductor">
            <button
              type="button"
              aria-pressed=${p.material === 'cobre' ? 'true' : 'false'}
              @click=${() => vm.circuitoVm.cambiarMaterial('cobre')}
            >
              ${p.material === 'cobre' ? iconoCheck() : null} Cobre (Cu)
            </button>
            <button
              type="button"
              aria-pressed=${p.material === 'aluminio' ? 'true' : 'false'}
              @click=${() => vm.circuitoVm.cambiarMaterial('aluminio')}
            >
              ${p.material === 'aluminio' ? iconoCheck() : null} Aluminio (Al)
            </button>
          </div>

          <div class="selector-conductores" role="group" aria-label="Elegir conductor a editar">
            <button
              type="button"
              class=${`tab-conductor ${this.conductorEditando === 'fase' ? 'activo' : ''}`}
              aria-pressed=${this.conductorEditando === 'fase' ? 'true' : 'false'}
              @click=${() => {
                this.conductorEditando = 'fase';
              }}
            >
              <small>Fase</small>
              <strong class="m3-num">${formatearNumeroAr(p.seccionFaseMm2, 1)} mm²</strong>
            </button>
            <button
              type="button"
              class=${`tab-conductor ${this.conductorEditando === 'neutro' ? 'activo' : ''}`}
              aria-pressed=${this.conductorEditando === 'neutro' ? 'true' : 'false'}
              @click=${() => {
                this.conductorEditando = 'neutro';
              }}
            >
              <small>Neutro</small>
              <strong class="m3-num">${formatearNumeroAr(p.seccionNeutroMm2, 1)} mm²</strong>
            </button>
            <button
              type="button"
              class=${`tab-conductor ${this.conductorEditando === 'tierra' ? 'activo' : ''} ${res?.tierraMenorQueActivos ? 'alerta' : ''}`}
              aria-pressed=${this.conductorEditando === 'tierra' ? 'true' : 'false'}
              @click=${() => {
                this.conductorEditando = 'tierra';
              }}
            >
              <small>Tierra (PE)</small>
              <strong class="m3-num">${formatearNumeroAr(p.seccionTierraMm2, 1)} mm²</strong>
            </button>
          </div>

          <ieba-chips-seccion
            .etiqueta=${etiquetaChipActiva}
            .valorActual=${valorSeccionActiva}
            @seleccionar=${(ev: CustomEvent<{ valor: number }>) => {
              if (this.conductorEditando === 'fase') {
                vm.circuitoVm.establecerSeccionFase(ev.detail.valor);
              } else if (this.conductorEditando === 'neutro') {
                vm.circuitoVm.establecerSeccionNeutro(ev.detail.valor);
              } else {
                vm.circuitoVm.establecerSeccionTierra(ev.detail.valor);
              }
            }}
            @personalizar=${() => {
              const clave: keyof ParametrosCircuito =
                this.conductorEditando === 'fase'
                  ? 'seccionFaseMm2'
                  : this.conductorEditando === 'neutro'
                    ? 'seccionNeutroMm2'
                    : 'seccionTierraMm2';
              this.editarCampo(etiquetaChipActiva, 'mm²', valorSeccionActiva, clave);
            }}
          ></ieba-chips-seccion>
        </section>

        <!-- ZONA DE PULGAR: RANGO DE LARGO, TEMPERATURA, CARGA Y CTA -->
        <section class="m3-card" aria-label="Rango de largo, temperatura y carga">
          <h3 class="m3-title-small">Largo (rango), temperatura y carga</h3>
          <div class="grilla-campos">
            <button
              type="button"
              class="m3-field-btn"
              @click=${() => this.editarCampo('Largo mínimo', 'm', p.largoMinM, 'largoMinM')}
            >
              <small>Largo mínimo</small>
              <span>${formatearNumeroAr(p.largoMinM, 1)} m</span>
            </button>
            <button
              type="button"
              class="m3-field-btn"
              @click=${() => this.editarCampo('Largo máximo', 'm', p.largoMaxM, 'largoMaxM')}
            >
              <small>Largo máximo</small>
              <span>${formatearNumeroAr(p.largoMaxM, 1)} m</span>
            </button>
            <button
              type="button"
              class="m3-field-btn"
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
              class="m3-field-btn"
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
              class="m3-field-btn"
              @click=${() => this.editarCampo('Corriente de carga', 'A', p.corrienteA, 'corrienteA')}
            >
              <small>Corriente (I)</small>
              <span>${formatearNumeroAr(p.corrienteA, 1)} A</span>
            </button>
            <button
              type="button"
              class="m3-field-btn"
              @click=${() =>
                this.editarCampo('Tensión nominal', 'V', p.tensionNominalV, 'tensionNominalV')}
            >
              <small>Tensión nominal</small>
              <span>${formatearNumeroAr(p.tensionNominalV, 0)} V</span>
            </button>
          </div>

          <details class="mas-params">
            <summary>Más parámetros (nombre de obra, cos φ, tolerancia)</summary>
            <div class="contenido-mas">
              <div class="m3-field-group">
                <label class="m3-field-label" for="nombre-obra">Nombre de obra / circuito</label>
                <input
                  id="nombre-obra"
                  class="m3-input"
                  type="text"
                  .value=${est.nombreSesion}
                  @input=${(ev: Event) => {
                    vm.circuitoVm.cambiarNombreSesion((ev.target as HTMLInputElement).value);
                  }}
                />
              </div>
              <div class="grilla-campos">
                <button
                  type="button"
                  class="m3-field-btn"
                  @click=${() => this.editarCampo('Factor de potencia cos(φ)', '', p.cosPhi, 'cosPhi')}
                >
                  <small>cos(φ)</small>
                  <span>${formatearNumeroAr(p.cosPhi, 2)}</span>
                </button>
                <button
                  type="button"
                  class="m3-field-btn"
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
            </div>
          </details>

          <div class="m3-banner info">
            ${iconoInfo()}
            <span>
              Planificación de medición: no reemplaza ni concluye ensayos de seguridad (aislación,
              continuidad de PE ni disparo de protecciones).
            </span>
          </div>

          <div class=${`fila-acciones ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
            <button
              type="button"
              class="m3-btn m3-btn-lg m3-btn-tonal btn-sec"
              @click=${() => {
                void vm.guardarSesionActual();
              }}
            >
              ${iconoGuardar()} Guardar
            </button>
            <button
              type="button"
              class="m3-btn m3-btn-lg m3-btn-filled btn-grow"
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
              ? html`<p class="m3-body">
                  Todavía no guardaste ninguna sesión. Usá «Guardar» para archivar este circuito.
                </p>`
              : sesiones.map(
                  (s) => html`
                    <div class="item-sesion">
                      <div>
                        <strong>${s.nombre}</strong>
                        <div class="m3-body">
                          ${s.circuito.sistema === 'monofasico' ? 'Monofásico' : 'Trifásico'} ·
                          ${formatearNumeroAr(s.circuito.seccionFaseMm2, 1)} mm²
                        </div>
                      </div>
                      <div class="fila-acciones">
                        <button
                          type="button"
                          class="m3-btn m3-btn-tonal"
                          @click=${() => {
                            void vm.cargarSesionGuardada(s.id);
                            this.hojaSesionesAbierta = false;
                          }}
                        >
                          Abrir
                        </button>
                        <button
                          type="button"
                          class="m3-btn m3-btn-text"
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
