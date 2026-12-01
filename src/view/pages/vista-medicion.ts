import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import {
  formatearCentroMasMenosAr,
  formatearNumeroAr,
  formatearRangoIntervaloAr,
} from '../../model/core/formato.js';
import {
  etiquetaConductor,
  etiquetaParConductores,
  paresDisponibles,
  type EntradaTransparencia,
  type ParConductores,
} from '../../model/core/tipos.js';
import type { ManoDominante } from '../../model/repositorios/interfaces.js';
import type { AppViewModel } from '../../viewmodel/app-vm.js';
import type { EstadoMedicionVm, PasoMedicion } from '../../viewmodel/medicion-vm.js';
import '../components/control-arco.js';
import {
  iconoAdvertencia,
  iconoAgregar,
  iconoCerrar,
  iconoCheck,
  iconoInfo,
  iconoPantallaActiva,
} from '../components/iconos.js';
import '../components/tarjeta-zona.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Vista Material 3 del flujo guiado de medición de pares desenergizados, despeje individual,
 * controles de coherencia y linealidad multi-punto.
 */
export class IebaVistaMedicion extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    appVm: { attribute: false },
    mano: { type: String },
    controlArcoHabilitado: { type: Boolean },
    pantallaActiva: { type: Boolean },
    pantallaActivaSoportada: { type: Boolean },
    estadoMedicion: { state: true },
    valorArcoActual: { state: true },
    nuevoPuntoEtiqueta: { state: true },
    nuevoPuntoDistMin: { state: true },
    nuevoPuntoDistMax: { state: true },
    nuevoPuntoRes: { state: true },
  };

  /** Estilos Material 3 para flujo guiado con una sola mano. */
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

      .barra-superior-med {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .stepper {
        flex: 1;
        display: flex;
        gap: 6px;
        overflow-x: auto;
        padding-bottom: 2px;
      }

      .paso-pill {
        flex: 1 0 auto;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        min-height: var(--ieba-touch-min);
        padding: 0 12px;
        border-radius: var(--md-sys-shape-full);
        border: 1px solid var(--md-sys-color-outline-variant);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface-variant);
        font-size: var(--md-sys-typescale-label-medium-size);
        font-weight: 600;
        cursor: pointer;
        touch-action: manipulation;
      }

      .paso-pill.activo {
        background: var(--md-sys-color-primary);
        color: var(--md-sys-color-on-primary);
        border-color: transparent;
      }

      .paso-pill.listo:not(.activo) {
        background: var(--md-sys-color-ok-container);
        color: var(--md-sys-color-on-ok-container);
        border-color: transparent;
      }

      .hero-lectura {
        padding: 16px;
        border-radius: var(--md-sys-shape-large);
        background: var(--md-sys-color-surface-container-lowest);
        box-shadow: var(--md-sys-elevation-1);
        border: 1px solid var(--md-sys-color-outline-variant);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .valor-hero {
        font-size: 1.55rem;
        font-weight: 700;
        color: var(--md-sys-color-primary);
        letter-spacing: -0.02em;
      }

      .lecturas-chips {
        display: flex;
        flex-wrap: wrap;
        gap: var(--ieba-touch-gap);
      }

      .chip-lectura {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        min-height: var(--ieba-touch-min);
        padding: 0 12px;
        border-radius: var(--md-sys-shape-small);
        border: 1px solid var(--md-sys-color-outline-variant);
        background: var(--md-sys-color-surface-container);
        color: var(--md-sys-color-on-surface);
        font-size: 0.9rem;
        font-weight: 600;
        cursor: pointer;
      }

      .fila {
        display: flex;
        gap: var(--ieba-touch-gap);
        flex-wrap: wrap;
        align-items: center;
      }

      .fila.zurda {
        flex-direction: row-reverse;
      }

      .btn-grow {
        flex: 2;
      }

      .btn-sec {
        flex: 1;
      }

      .grilla-despeje {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
        gap: 10px;
      }

      .caja-cond {
        padding: 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface-container-lowest);
        border: 1px solid var(--md-sys-color-outline-variant);
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .grilla-punto {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: var(--ieba-touch-gap);
      }

      .zona-pasos-inferior {
        padding: 12px;
        border-radius: var(--md-sys-shape-large);
        background: var(--md-sys-color-surface-container);
        display: flex;
        flex-direction: column;
        gap: 6px;
        touch-action: pan-y;
      }

      .pista-gesto {
        font-size: var(--md-sys-typescale-label-small-size);
        color: var(--md-sys-color-on-surface-variant);
        text-align: center;
      }

      .item-punto {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        padding: 10px 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface-container-lowest);
        border: 1px solid var(--md-sys-color-outline-variant);
      }

      .salto {
        color: var(--md-sys-color-error);
        font-weight: 700;
      }
    `,
  ];

  /** Referencia al ViewModel raíz. */
  declare appVm: AppViewModel | null;
  /** Preferencia de mano para espejar controles. */
  declare mano: ManoDominante;
  /** Muestra el control en arco experimental solo si el usuario lo activó en Ajustes. */
  declare controlArcoHabilitado: boolean;
  /** Estado actual del bloqueo de pantalla encendida. */
  declare pantallaActiva: boolean;
  /** Indica si el navegador soporta Wake Lock. */
  declare pantallaActivaSoportada: boolean;
  /** Instantánea reactiva del ViewModel de medición. */
  declare estadoMedicion: EstadoMedicionVm | null;
  /** Valor en edición dentro del control en arco experimental. */
  declare valorArcoActual: number;
  /** Etiqueta del próximo punto de linealidad a agregar. */
  declare nuevoPuntoEtiqueta: string;
  /** Distancia mínima del próximo punto de linealidad (m). */
  declare nuevoPuntoDistMin: number;
  /** Distancia máxima del próximo punto de linealidad (m). */
  declare nuevoPuntoDistMax: number;
  /** Resistencia medida del próximo punto de linealidad (Ω). */
  declare nuevoPuntoRes: number;

  /** Cancelador de suscripción al ViewModel. */
  private cancelarSuscripcion: (() => void) | null = null;
  /** Posición X inicial de un gesto horizontal opcional (solo lejos de los bordes de pantalla). */
  private swipeInicioX: number | null = null;
  /** Temporizador de pulsación larga opcional para repetir la última lectura. */
  private temporizadorPulsacionLarga: ReturnType<typeof setTimeout> | null = null;

  /** Inicializa valores por defecto. */
  constructor() {
    super();
    this.appVm = null;
    this.mano = 'derecha';
    this.controlArcoHabilitado = false;
    this.pantallaActiva = false;
    this.pantallaActivaSoportada = false;
    this.estadoMedicion = null;
    this.valorArcoActual = 0.42;
    this.nuevoPuntoEtiqueta = 'Boca 1';
    this.nuevoPuntoDistMin = 10;
    this.nuevoPuntoDistMax = 10;
    this.nuevoPuntoRes = 0.14;
  }

  /** Suscribe la vista al ViewModel de medición. */
  protected override willUpdate(cambiadas: Map<string, unknown>): void {
    if (cambiadas.has('appVm')) {
      this.cancelarSuscripcion?.();
      this.cancelarSuscripcion = null;
      if (this.appVm) {
        this.estadoMedicion = this.appVm.medicionVm.estado.obtener();
        this.cancelarSuscripcion = this.appVm.medicionVm.estado.suscribir((nuevo) => {
          this.estadoMedicion = nuevo;
        });
      }
    }
  }

  /** Limpia suscripciones y temporizadores al desmontar. */
  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.cancelarSuscripcion?.();
    if (this.temporizadorPulsacionLarga) clearTimeout(this.temporizadorPulsacionLarga);
  }

  /** Abre el teclado numérico inferior para ingresar una lectura o parámetro. */
  private abrirTeclado(
    etiqueta: string,
    unidad: string,
    valorInicial: string,
    alConfirmar: (valor: number) => void,
  ): void {
    this.dispatchEvent(
      new CustomEvent('abrir-teclado', {
        detail: { etiqueta, unidad, valorInicial, alConfirmar },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Abre la hoja inferior de transparencia con las fórmulas seleccionadas. */
  private abrirTransparencia(entradas: readonly EntradaTransparencia[]): void {
    this.dispatchEvent(
      new CustomEvent<{ entradas: readonly EntradaTransparencia[] }>('ver-transparencia', {
        detail: { entradas },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Inicia detección de swipe horizontal OPCIONAL lejos de los bordes (36 px). */
  private inicioSwipeBarra(ev: PointerEvent): void {
    const ancho = typeof window !== 'undefined' ? window.innerWidth : 400;
    if (ev.clientX < 36 || ev.clientX > ancho - 36) {
      this.swipeInicioX = null;
      return;
    }
    this.swipeInicioX = ev.clientX;
  }

  /** Evalúa el fin del swipe horizontal opcional sobre la zona inferior. */
  private finSwipeBarra(ev: PointerEvent): void {
    if (this.swipeInicioX === null || !this.appVm) return;
    const dx = ev.clientX - this.swipeInicioX;
    this.swipeInicioX = null;
    if (Math.abs(dx) < 60) return;
    if (dx < 0) {
      this.appVm.medicionVm.avanzarPaso();
    } else {
      this.appVm.medicionVm.retrocederPaso();
    }
  }

  /** Inicia detección opcional de pulsación larga (550 ms) para repetir la última lectura. */
  private iniciarPulsacionLarga(indicePar: 0 | 1 | 2, ultimaLectura: number | undefined): void {
    if (ultimaLectura === undefined) return;
    this.temporizadorPulsacionLarga = setTimeout(() => {
      this.appVm?.medicionVm.agregarLectura(indicePar, ultimaLectura);
      this.appVm?.mostrarSnackbar(
        `Lectura repetida (${formatearNumeroAr(ultimaLectura, 3)} Ω) por pulsación larga.`,
      );
      this.temporizadorPulsacionLarga = null;
    }, 550);
  }

  /** Cancela la pulsación larga si el dedo se levantó antes del umbral. */
  private cancelarPulsacionLarga(): void {
    if (this.temporizadorPulsacionLarga) {
      clearTimeout(this.temporizadorPulsacionLarga);
      this.temporizadorPulsacionLarga = null;
    }
  }

  /** Serializa un par como valor de `<select>`. */
  private claveSelectPar(par: ParConductores): string {
    return `${par.a}|${par.b}`;
  }

  /** Renderiza el paso de medición individual de uno de los 3 pares (pasos 1, 2 o 3). */
  private renderizarPasoPar(
    indice: 0 | 1 | 2,
    est: EstadoMedicionVm,
    vm: AppViewModel,
  ): TemplateResult {
    const item = est.pares[indice];
    const sistema = vm.circuitoVm.estado.obtener().parametros.sistema;
    const opcionesPares = paresDisponibles(sistema);
    const puentes = vm.equipamientoVm.estado.obtener().puentes;
    const ultimaLectura = item.registro.lecturasOhm[item.registro.lecturasOhm.length - 1];

    return html`
      <!-- LECTURA EN VIVO ARRIBA -->
      <section
        class="hero-lectura"
        aria-label=${`Resultados de ${etiquetaParConductores(item.registro.par)}`}
      >
        <div class="fila">
          <h2 class="m3-title-medium">
            Medición ${indice + 1}: ${etiquetaParConductores(item.registro.par)}
          </h2>
          <span class=${`m3-badge ${item.registro.lecturasOhm.length >= 3 ? 'ok' : 'tonal'}`}>
            ${item.registro.lecturasOhm.length}/3 lecturas
          </span>
        </div>

        ${
          item.resultado
            ? html`
                <div class="valor-hero m3-num">
                  ${formatearCentroMasMenosAr(item.resultado.intervaloOhm, 'Ω')}
                </div>
                <p class="m3-body">
                  Media bruta: ${formatearNumeroAr(item.resultado.mediaBrutaOhm, 3)} Ω · Fuente
                  dominante: <strong>${item.resultado.fuenteDominante.replace('_', ' ')}</strong>
                </p>
                ${item.resultado.avisos.map(
                  (a) => html`<div class="m3-banner warn">${iconoAdvertencia()} ${a}</div>`,
                )}
                <ieba-tarjeta-zona .interpretacion=${item.interpretacion}></ieba-tarjeta-zona>
                <div>
                  <button
                    type="button"
                    class="m3-btn m3-btn-text"
                    @click=${() => {
                      if (item.resultado) this.abrirTransparencia([item.resultado.transparencia]);
                    }}
                  >
                    ${iconoInfo()} Desglose de incertidumbre del par
                  </button>
                </div>
              `
            : html`
                <p class="m3-body">
                  Tomá al menos 3 lecturas reponiendo las puntas o el puente entre cada toma para
                  estimar la dispersión de contacto.
                </p>
              `
        }
        ${
          item.registro.lecturasOhm.length > 0
            ? html`
                <div class="lecturas-chips" aria-label="Lecturas registradas">
                  ${item.registro.lecturasOhm.map(
                    (lect, idx) => html`
                      <button
                        type="button"
                        class="chip-lectura m3-num"
                        @click=${() => vm.medicionVm.eliminarLectura(indice, idx)}
                        aria-label=${`Eliminar lectura ${idx + 1} de ${formatearNumeroAr(lect, 3)} ohmios`}
                      >
                        #${idx + 1}: ${formatearNumeroAr(lect, 3)} Ω ${iconoCerrar('m3-icono-sm')}
                      </button>
                    `,
                  )}
                </div>
              `
            : null
        }
      </section>

      <!-- ENTRADAS EN ZONA DE PULGAR -->
      <section class="m3-card" aria-label="Configuración y carga de lecturas del par">
        <div class="m3-field-group">
          <label class="m3-field-label" for=${`par-select-${indice}`}>Qué par estás midiendo</label>
          <select
            id=${`par-select-${indice}`}
            class="m3-select"
            aria-label="Par de conductores medido"
            .value=${this.claveSelectPar(item.registro.par)}
            @change=${(ev: Event) => {
              const sel = (ev.target as HTMLSelectElement).value;
              const elegido = opcionesPares.find((op) => this.claveSelectPar(op) === sel);
              if (elegido) vm.medicionVm.cambiarParConductores(indice, elegido);
            }}
          >
            ${opcionesPares.map(
              (op) => html`
                <option
                  value=${this.claveSelectPar(op)}
                  ?selected=${this.claveSelectPar(op) === this.claveSelectPar(item.registro.par)}
                >
                  ${etiquetaParConductores(op)}
                </option>
              `,
            )}
          </select>
        </div>

        <div class="m3-field-group">
          <label class="m3-field-label" for=${`puente-select-${indice}`}>
            Juego de puentes descontado
          </label>
          <select
            id=${`puente-select-${indice}`}
            class="m3-select"
            aria-label="Juego de puentes utilizado"
            .value=${item.registro.puenteId ?? ''}
            @change=${(ev: Event) => {
              const val = (ev.target as HTMLSelectElement).value;
              vm.medicionVm.cambiarPuenteDePar(indice, val === '' ? null : val);
            }}
          >
            <option value="">Sin descuento de puente (0 Ω)</option>
            ${puentes.map(
              (p) => html`
                <option value=${p.id} ?selected=${item.registro.puenteId === p.id}>
                  ${p.nombre} (${formatearNumeroAr(p.resistenciaActualOhm, 3)} Ω)
                </option>
              `,
            )}
          </select>
        </div>

        ${
          this.controlArcoHabilitado
            ? html`
                <ieba-control-arco
                  etiqueta=${`Lectura para ${etiquetaParConductores(item.registro.par)}`}
                  unidad="Ω"
                  .min=${0}
                  .max=${2.5}
                  .paso=${0.01}
                  .valor=${this.valorArcoActual}
                  .mano=${this.mano}
                  @cambio-valor=${(ev: CustomEvent<{ valor: number }>) => {
                    this.valorArcoActual = ev.detail.valor;
                  }}
                  @confirmar=${(ev: CustomEvent<{ valor: number }>) => {
                    vm.medicionVm.agregarLectura(indice, ev.detail.valor);
                  }}
                  @usar-teclado=${() =>
                    this.abrirTeclado(
                      `Lectura ${etiquetaParConductores(item.registro.par)}`,
                      'Ω',
                      ultimaLectura !== undefined ? ultimaLectura.toString().replace('.', ',') : '',
                      (v) => vm.medicionVm.agregarLectura(indice, v),
                    )}
                ></ieba-control-arco>
              `
            : null
        }

        <div class=${`fila ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
          ${
            ultimaLectura !== undefined
              ? html`
                  <button
                    type="button"
                    class="m3-btn m3-btn-lg m3-btn-tonal btn-sec"
                    @click=${() => vm.medicionVm.agregarLectura(indice, ultimaLectura)}
                  >
                    Repetir (${formatearNumeroAr(ultimaLectura, 3)} Ω)
                  </button>
                `
              : null
          }
          <button
            type="button"
            class="m3-btn m3-btn-lg m3-btn-filled btn-grow"
            @pointerdown=${() => this.iniciarPulsacionLarga(indice, ultimaLectura)}
            @pointerup=${this.cancelarPulsacionLarga}
            @pointercancel=${this.cancelarPulsacionLarga}
            @click=${() =>
              this.abrirTeclado(
                `Lectura ${etiquetaParConductores(item.registro.par)}`,
                'Ω',
                ultimaLectura !== undefined ? ultimaLectura.toString().replace('.', ',') : '',
                (v) => vm.medicionVm.agregarLectura(indice, v),
              )}
          >
            ${iconoAgregar()} + Agregar lectura (Ω)
          </button>
        </div>
      </section>
    `;
  }

  /** Renderiza el paso 4: despeje de cada conductor, controles de coherencia y linealidad. */
  private renderizarPasoDespeje(est: EstadoMedicionVm, vm: AppViewModel): TemplateResult {
    const instrumento = vm.equipamientoVm.obtenerInstrumentoActivo();

    return html`
      <section class="m3-card-elevated" aria-label="Despeje individual de conductores">
        <h2 class="m3-title-medium">Despeje individual (3 sumas)</h2>
        ${
          est.errorTriada
            ? html`<div class="m3-banner warn" role="alert">
                ${iconoAdvertencia()} ${est.errorTriada}
              </div>`
            : null
        }
        ${
          est.despeje
            ? html`
                <div class="grilla-despeje">
                  ${est.despeje.conductores.map((idCond) => {
                    const resCond = est.despeje?.porConductor[idCond];
                    if (!resCond) return null;
                    return html`
                      <div class="caja-cond">
                        <span class="m3-title-small">${etiquetaConductor(idCond)}</span>
                        <div class="valor-hero m3-num">
                          ${formatearCentroMasMenosAr(resCond.intervaloOhm, 'Ω')}
                        </div>
                        ${
                          resCond.incluyeNoPositivos
                            ? html`<span class="salto">Incluye ≤ 0 Ω (revisar cero/ruido)</span>`
                            : null
                        }
                      </div>
                    `;
                  })}
                </div>

                ${est.despeje.avisos.map(
                  (a) => html`<div class="m3-banner warn">${iconoAdvertencia()} ${a}</div>`,
                )}
                ${est.despeje.conductores.map((idCond) => {
                  const interp = est.interpretacionConductores[idCond];
                  return interp
                    ? html`<ieba-tarjeta-zona .interpretacion=${interp}></ieba-tarjeta-zona>`
                    : null;
                })}

                <div>
                  <button
                    type="button"
                    class="m3-btn m3-btn-text"
                    @click=${() => {
                      if (est.despeje) this.abrirTransparencia([est.despeje.transparencia]);
                    }}
                  >
                    ${iconoInfo()} Ver fórmula del despeje
                  </button>
                </div>
              `
            : html`
                <p class="m3-body">
                  Cargá al menos una lectura en los 3 pares formando un triángulo cerrado de 3
                  conductores (por ejemplo Línea y Neutro, Línea y Tierra, Neutro y Tierra) para
                  despejar cada conductor individualmente.
                </p>
              `
        }
      </section>

      ${
        est.relacionTierraFase || est.simetriaFaseNeutro || est.estimacionLargo
          ? html`
              <section class="m3-card" aria-label="Controles de coherencia">
                <h2 class="m3-title-medium">Controles de coherencia</h2>
                ${
                  est.relacionTierraFase
                    ? html`
                        <ieba-tarjeta-zona
                          .interpretacion=${est.relacionTierraFase.interpretacion}
                        ></ieba-tarjeta-zona>
                      `
                    : null
                }
                ${
                  est.simetriaFaseNeutro
                    ? html`
                        <ieba-tarjeta-zona
                          .interpretacion=${est.simetriaFaseNeutro.interpretacion}
                        ></ieba-tarjeta-zona>
                      `
                    : null
                }
                ${
                  est.estimacionLargo
                    ? html`
                        <p class="m3-body m3-num">
                          <strong>Largo desde Fase:</strong>
                          ${formatearRangoIntervaloAr(est.estimacionLargo.largoDesdeFaseM, 'm', 1)}
                          ·
                          <strong>Desde Neutro:</strong>
                          ${formatearRangoIntervaloAr(est.estimacionLargo.largoDesdeNeutroM, 'm', 1)}
                        </p>
                        <ieba-tarjeta-zona
                          .interpretacion=${est.estimacionLargo.interpretacion}
                        ></ieba-tarjeta-zona>
                        <div>
                          <button
                            type="button"
                            class="m3-btn m3-btn-text"
                            @click=${() => {
                              if (est.estimacionLargo) {
                                this.abrirTransparencia([est.estimacionLargo.transparencia]);
                              }
                            }}
                          >
                            ${iconoInfo()} Fórmula de estimación de largo
                          </button>
                        </div>
                      `
                    : null
                }
              </section>
            `
          : null
      }

      <!-- LINEALIDAD EN VARIOS PUNTOS DEL RECORRIDO -->
      <section class="m3-card" aria-label="Linealidad en varios puntos del recorrido">
        <h2 class="m3-title-medium">Linealidad en el recorrido</h2>

        ${
          est.errorLinealidad
            ? html`<div class="m3-banner warn">${iconoAdvertencia()} ${est.errorLinealidad}</div>`
            : null
        }
        ${
          est.linealidad
            ? html`
                <div
                  class=${`m3-banner ${est.linealidad.zona === 'compatible' ? 'ok' : est.linealidad.zona === 'no_concluyente' ? 'warn' : 'error'}`}
                >
                  <span
                    ><strong>${est.linealidad.etiquetaZona}:</strong>
                    ${est.linealidad.resumen}</span
                  >
                </div>
                ${est.linealidad.puntosEvaluados.map(
                  (pt) => html`
                    <div class="item-punto">
                      <span class="m3-num">
                        <strong>${pt.etiqueta}</strong>
                        (${formatearRangoIntervaloAr(pt.distanciaAcumuladaM, 'm', 1)}):
                        ${formatearRangoIntervaloAr(pt.resistenciaOhm, 'Ω')}
                        ${
                          pt.saltoSospechoso
                            ? html`<span class="salto"> · Posible salto/empalme</span>`
                            : null
                        }
                      </span>
                      <button
                        type="button"
                        class="m3-btn m3-btn-text"
                        @click=${() => vm.medicionVm.eliminarPuntoRecorrido(pt.id)}
                      >
                        Quitar
                      </button>
                    </div>
                  `,
                )}
                ${est.linealidad.hipotesis.map(
                  (h) => html`
                    <div class="caja-cond">
                      <strong>${h.titulo}</strong>
                      <p class="m3-body">${h.explicacion}</p>
                      <p class="m3-body">
                        <strong>Siguiente medición:</strong> ${h.siguienteMedicion}
                      </p>
                    </div>
                  `,
                )}
                <div>
                  <button
                    type="button"
                    class="m3-btn m3-btn-text"
                    @click=${() => {
                      if (est.linealidad) this.abrirTransparencia([est.linealidad.transparencia]);
                    }}
                  >
                    ${iconoInfo()} Fórmula de linealidad
                  </button>
                </div>
              `
            : html`
                <p class="m3-body">
                  Agregá al menos 2 puntos (recomendado 3 o más) a lo largo del circuito para
                  verificar si la resistencia crece linealmente con la distancia.
                </p>
                ${est.puntosRecorrido.map(
                  (pt) => html`
                    <div class="item-punto">
                      <span class="m3-num">
                        ${pt.etiqueta} (${pt.modoDistancia === 'acumulada' ? 'acum.' : 'tramo'}
                        ${formatearNumeroAr(pt.distanciaMinM, 1)}–${formatearNumeroAr(pt.distanciaMaxM, 1)}
                        m): ${formatearNumeroAr(pt.resistenciaOhm, 3)} Ω
                      </span>
                      <button
                        type="button"
                        class="m3-btn m3-btn-text"
                        @click=${() => vm.medicionVm.eliminarPuntoRecorrido(pt.id)}
                      >
                        Quitar
                      </button>
                    </div>
                  `,
                )}
              `
        }

        <div class="m3-segmented" role="group" aria-label="Modo de ingreso de distancia">
          <button
            type="button"
            aria-pressed=${est.modoDistanciaDefault === 'acumulada' ? 'true' : 'false'}
            @click=${() => vm.medicionVm.cambiarModoDistancia('acumulada')}
          >
            ${est.modoDistanciaDefault === 'acumulada' ? iconoCheck() : null} Acumulada
          </button>
          <button
            type="button"
            aria-pressed=${est.modoDistanciaDefault === 'incremental' ? 'true' : 'false'}
            @click=${() => vm.medicionVm.cambiarModoDistancia('incremental')}
          >
            ${est.modoDistanciaDefault === 'incremental' ? iconoCheck() : null} Incremental
          </button>
        </div>

        <div class="m3-field-group">
          <label class="m3-field-label" for="etiqueta-punto">Etiqueta del punto</label>
          <input
            id="etiqueta-punto"
            class="m3-input"
            type="text"
            .value=${this.nuevoPuntoEtiqueta}
            @input=${(ev: Event) => {
              this.nuevoPuntoEtiqueta = (ev.target as HTMLInputElement).value;
            }}
          />
        </div>

        <div class="grilla-punto">
          <button
            type="button"
            class="m3-field-btn"
            @click=${() =>
              this.abrirTeclado(
                est.modoDistanciaDefault === 'acumulada' ? 'Distancia mín.' : 'Tramo mín.',
                'm',
                this.nuevoPuntoDistMin.toString().replace('.', ','),
                (v) => {
                  this.nuevoPuntoDistMin = v;
                  if (this.nuevoPuntoDistMax < v) this.nuevoPuntoDistMax = v;
                },
              )}
          >
            <small>Dist. mín</small>
            <span>${formatearNumeroAr(this.nuevoPuntoDistMin, 1)} m</span>
          </button>
          <button
            type="button"
            class="m3-field-btn"
            @click=${() =>
              this.abrirTeclado(
                est.modoDistanciaDefault === 'acumulada' ? 'Distancia máx.' : 'Tramo máx.',
                'm',
                this.nuevoPuntoDistMax.toString().replace('.', ','),
                (v) => {
                  this.nuevoPuntoDistMax = v;
                },
              )}
          >
            <small>Dist. máx</small>
            <span>${formatearNumeroAr(this.nuevoPuntoDistMax, 1)} m</span>
          </button>
          <button
            type="button"
            class="m3-field-btn"
            @click=${() =>
              this.abrirTeclado(
                'Resistencia medida',
                'Ω',
                this.nuevoPuntoRes.toString().replace('.', ','),
                (v) => {
                  this.nuevoPuntoRes = v;
                },
              )}
          >
            <small>Resistencia</small>
            <span>${formatearNumeroAr(this.nuevoPuntoRes, 3)} Ω</span>
          </button>
        </div>

        <button
          type="button"
          class="m3-btn m3-btn-lg m3-btn-filled"
          @click=${() => {
            vm.medicionVm.agregarPuntoRecorrido({
              etiqueta: this.nuevoPuntoEtiqueta.trim() || `Boca ${est.puntosRecorrido.length + 1}`,
              modoDistancia: est.modoDistanciaDefault,
              distanciaMinM: this.nuevoPuntoDistMin,
              distanciaMaxM: Math.max(this.nuevoPuntoDistMin, this.nuevoPuntoDistMax),
              resistenciaOhm: this.nuevoPuntoRes,
              incertidumbreOhm: Math.max(0.015, instrumento.resolucionOhm * 2),
            });
            this.nuevoPuntoEtiqueta = `Boca ${est.puntosRecorrido.length + 2}`;
          }}
        >
          ${iconoAgregar()} Agregar punto al recorrido
        </button>
      </section>
    `;
  }

  /** Renderiza el asistente completo de medición guiada en Material 3. */
  override render(): TemplateResult {
    const est = this.estadoMedicion;
    const vm = this.appVm;
    if (!est || !vm) {
      return html`<div class="contenedor"><p class="m3-body">Cargando medición…</p></div>`;
    }

    const sistema = vm.circuitoVm.estado.obtener().parametros.sistema;
    const instrumento = vm.equipamientoVm.obtenerInstrumentoActivo();

    const etiquetasPasos: readonly {
      readonly paso: PasoMedicion;
      readonly texto: string;
      readonly listo: boolean;
    }[] = [
      { paso: 0, texto: '1. Prep.', listo: est.desenergizadoVerificado },
      {
        paso: 1,
        texto: `2. ${est.pares[0].registro.par.a}-${est.pares[0].registro.par.b}`,
        listo: est.pares[0].registro.lecturasOhm.length >= 3,
      },
      {
        paso: 2,
        texto: `3. ${est.pares[1].registro.par.a}-${est.pares[1].registro.par.b}`,
        listo: est.pares[1].registro.lecturasOhm.length >= 3,
      },
      {
        paso: 3,
        texto: `4. ${est.pares[2].registro.par.a}-${est.pares[2].registro.par.b}`,
        listo: est.pares[2].registro.lecturasOhm.length >= 3,
      },
      { paso: 4, texto: '5. Despeje', listo: est.despeje !== null },
    ];

    return html`
      <div class="contenedor">
        <!-- STEPPER + WAKE LOCK -->
        <div class="barra-superior-med">
          <nav class="stepper" aria-label="Pasos de medición guiada">
            ${etiquetasPasos.map(
              (item) => html`
                <button
                  type="button"
                  class=${`paso-pill ${est.pasoActual === item.paso ? 'activo' : ''} ${item.listo ? 'listo' : ''}`}
                  aria-current=${est.pasoActual === item.paso ? 'step' : 'false'}
                  @click=${() => vm.medicionVm.irAPaso(item.paso)}
                >
                  ${item.listo && est.pasoActual !== item.paso ? iconoCheck() : null}
                  <span>${item.texto}</span>
                </button>
              `,
            )}
          </nav>
          ${
            this.pantallaActivaSoportada
              ? html`
                  <button
                    type="button"
                    class=${`m3-icon-btn ${this.pantallaActiva ? 'activo' : ''}`}
                    aria-label=${
                      this.pantallaActiva
                        ? 'Mantener pantalla encendida: activo'
                        : 'Mantener pantalla encendida: inactivo'
                    }
                    aria-pressed=${this.pantallaActiva ? 'true' : 'false'}
                    @click=${() => {
                      void vm.alternarPantallaActiva();
                    }}
                  >
                    ${iconoPantallaActiva('m3-icono')}
                  </button>
                `
              : null
          }
        </div>

        ${
          est.pasoActual === 0
            ? html`
                <section class="m3-card-elevated" aria-label="Verificación de seguridad previa">
                  <div class=${`m3-banner ${est.desenergizadoVerificado ? 'ok' : 'warn'}`}>
                    ${est.desenergizadoVerificado ? iconoCheck() : iconoAdvertencia()}
                    <span>
                      <strong>Circuito desenergizado obligatorio:</strong> estas mediciones de lazo
                      se hacen únicamente con el circuito seccionado y tras verificar ausencia de
                      tensión.
                    </span>
                  </div>
                  <button
                    type="button"
                    class=${`m3-btn m3-btn-lg ${est.desenergizadoVerificado ? 'm3-btn-tonal' : 'm3-btn-filled'}`}
                    aria-pressed=${est.desenergizadoVerificado ? 'true' : 'false'}
                    @click=${() =>
                      vm.medicionVm.establecerDesenergizadoVerificado(!est.desenergizadoVerificado)}
                  >
                    ${est.desenergizadoVerificado ? iconoCheck() : null}
                    ${
                      est.desenergizadoVerificado
                        ? '✓ Circuito desenergizado verificado'
                        : 'Confirmar circuito desenergizado'
                    }
                  </button>
                </section>

                <section class="m3-card" aria-label="Instrumento y tríada de pares">
                  <h2 class="m3-title-medium">Equipo activo y pares a medir</h2>
                  <p class="m3-body">
                    <strong>${instrumento.nombre}</strong> ·
                    ${instrumento.tipoConexion === '2_hilos' ? '2 hilos con cero' : '4 hilos Kelvin'}
                    · resolución ${formatearNumeroAr(instrumento.resolucionOhm, 3)} Ω
                  </p>

                  ${
                    sistema === 'trifasico'
                      ? html`
                          <div class="fila">
                            <button
                              type="button"
                              class="m3-btn m3-btn-tonal"
                              @click=${() => vm.medicionVm.aplicarTriada('L1', 'N', 'PE')}
                            >
                              L1 · N · PE
                            </button>
                            <button
                              type="button"
                              class="m3-btn m3-btn-tonal"
                              @click=${() => vm.medicionVm.aplicarTriada('L1', 'L2', 'PE')}
                            >
                              L1 · L2 · PE
                            </button>
                            <button
                              type="button"
                              class="m3-btn m3-btn-tonal"
                              @click=${() => vm.medicionVm.aplicarTriada('L1', 'L2', 'L3')}
                            >
                              L1 · L2 · L3
                            </button>
                          </div>
                        `
                      : html`
                          <p class="m3-body">
                            Pares planificados:
                            <strong>${etiquetaParConductores(est.pares[0].registro.par)}</strong>,
                            <strong>${etiquetaParConductores(est.pares[1].registro.par)}</strong> y
                            <strong>${etiquetaParConductores(est.pares[2].registro.par)}</strong>.
                          </p>
                        `
                  }
                </section>
              `
            : null
        }
        ${est.pasoActual === 1 ? this.renderizarPasoPar(0, est, vm) : null}
        ${est.pasoActual === 2 ? this.renderizarPasoPar(1, est, vm) : null}
        ${est.pasoActual === 3 ? this.renderizarPasoPar(2, est, vm) : null}
        ${est.pasoActual === 4 ? this.renderizarPasoDespeje(est, vm) : null}

        <!-- BARRA INFERIOR DE PASOS (CON SWIPE HORIZONTAL OPCIONAL LEJOS DE BORDES) -->
        <div
          class="zona-pasos-inferior"
          @pointerdown=${this.inicioSwipeBarra}
          @pointerup=${this.finSwipeBarra}
        >
          <div class=${`fila ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
            <button
              type="button"
              class="m3-btn m3-btn-lg m3-btn-tonal btn-sec"
              ?disabled=${est.pasoActual === 0}
              @click=${() => vm.medicionVm.retrocederPaso()}
            >
              ← Paso anterior
            </button>
            <button
              type="button"
              class="m3-btn m3-btn-lg m3-btn-filled btn-grow"
              ?disabled=${est.pasoActual === 4}
              @click=${() => vm.medicionVm.avanzarPaso()}
            >
              ${est.pasoActual === 3 ? 'Ver despeje →' : 'Siguiente paso →'}
            </button>
          </div>
          <span class="pista-gesto">
            Atajo opcional: deslizá horizontalmente sobre esta barra para avanzar o volver.
          </span>
        </div>
      </div>
    `;
  }
}

if (!customElements.get('ieba-vista-medicion')) {
  customElements.define('ieba-vista-medicion', IebaVistaMedicion);
}
