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
import '../components/tarjeta-zona.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Vista declarativa del flujo guiado de medición de pares desenergizados, despeje individual,
 * controles de coherencia y linealidad en varios puntos del recorrido.
 *
 * Incluye atajos gestuales OPCIONALES (deslizar horizontal en la barra inferior lejos de los bordes
 * y pulsación larga para repetir la última lectura), todos con su botón visible equivalente.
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

  /** Estilos Material 3 pensados para uso con una sola mano en obra. */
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

      .barra-pasos {
        display: flex;
        gap: 6px;
        overflow-x: auto;
        padding-bottom: 4px;
      }

      .paso-btn {
        flex: 1 0 auto;
        min-height: var(--ieba-touch-min);
        padding: 6px 10px;
        border-radius: var(--md-sys-shape-full);
        border: 1px solid var(--md-sys-color-outline);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
        font-size: 0.84rem;
        font-weight: 700;
        cursor: pointer;
      }

      .paso-btn.activo {
        background: var(--md-sys-color-primary);
        color: var(--md-sys-color-on-primary);
        border-color: var(--md-sys-color-primary);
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

      .alerta-seguridad {
        padding: 14px;
        border-radius: var(--md-sys-shape-large);
        background: var(--md-sys-color-warn-container);
        color: var(--md-sys-color-on-warn-container);
        border: 2px solid var(--md-sys-color-warn);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .alerta-seguridad.confirmada {
        background: var(--md-sys-color-ok-container);
        color: var(--md-sys-color-on-ok-container);
        border-color: var(--md-sys-color-ok);
      }

      h2,
      h3 {
        margin: 0;
        font-size: 1.02rem;
      }

      p {
        margin: 0;
        font-size: 0.92rem;
        line-height: 1.4;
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

      button {
        font-family: var(--md-sys-typescale-font);
        min-height: var(--ieba-touch-min);
        padding: 8px 14px;
        border-radius: var(--md-sys-shape-medium);
        border: 1px solid var(--md-sys-color-outline);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
        font-weight: 700;
        font-size: 0.92rem;
        cursor: pointer;
        touch-action: manipulation;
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

      select,
      input[type='text'] {
        width: 100%;
        min-height: var(--ieba-touch-min);
        padding: 8px 12px;
        border-radius: var(--md-sys-shape-medium);
        border: 1px solid var(--md-sys-color-outline);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
        font-size: 0.95rem;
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
        padding: 4px 12px;
        border-radius: var(--md-sys-shape-full);
        background: var(--md-sys-color-surface-container-highest);
        border: 1px solid var(--md-sys-color-outline-variant);
        font-family: var(--md-sys-typescale-mono);
        font-weight: 700;
      }

      .resumen-mono {
        font-family: var(--md-sys-typescale-mono);
        font-size: 1.15rem;
        font-weight: 800;
      }

      .grilla-despeje {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 10px;
      }

      .caja-cond {
        padding: 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface);
        border: 1px solid var(--md-sys-color-outline-variant);
      }

      .zona-navegacion-inferior {
        padding: 12px;
        border-radius: var(--md-sys-shape-large);
        background: var(--md-sys-color-surface-container);
        border: 1px solid var(--md-sys-color-outline-variant);
        display: flex;
        flex-direction: column;
        gap: 8px;
        touch-action: pan-y;
      }

      .pista-gesto {
        font-size: 0.78rem;
        color: var(--md-sys-color-on-surface-variant);
        text-align: center;
      }

      .aviso {
        padding: 10px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-warn-container);
        color: var(--md-sys-color-on-warn-container);
        font-size: 0.86rem;
        font-weight: 600;
      }

      .salto {
        color: var(--md-sys-color-error);
        font-weight: 800;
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

  /**
   * Inicia detección de swipe horizontal OPCIONAL solo si el toque arranca lejos de los bordes
   * (margen de 36 px) para no interferir con el gesto «atrás» del sistema operativo.
   */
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
      <!-- RESULTADOS ARRIBA -->
      <section
        class="tarjeta"
        aria-label=${`Resultados de ${etiquetaParConductores(item.registro.par)}`}
      >
        <h2>Medición ${indice + 1}: ${etiquetaParConductores(item.registro.par)}</h2>
        ${
          item.resultado
            ? html`
                <div class="resumen-mono">
                  ${formatearCentroMasMenosAr(item.resultado.intervaloOhm, 'Ω')}
                </div>
                <p>
                  ${item.resultado.cantidadLecturas}
                  lectura${item.resultado.cantidadLecturas === 1 ? '' : 's'} · Media bruta:
                  ${formatearNumeroAr(item.resultado.mediaBrutaOhm, 3)} Ω · Fuente dominante:
                  <strong>${item.resultado.fuenteDominante.replace('_', ' ')}</strong>
                </p>
                ${item.resultado.avisos.map((a) => html`<div class="aviso">${a}</div>`)}
                <ieba-tarjeta-zona .interpretacion=${item.interpretacion}></ieba-tarjeta-zona>
                <button
                  type="button"
                  @click=${() => {
                    if (item.resultado) this.abrirTransparencia([item.resultado.transparencia]);
                  }}
                >
                  Ver desglose de incertidumbre del par
                </button>
              `
            : html`
                <p>
                  Cargá al menos 3 lecturas reponiendo las puntas o el puente entre cada toma para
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
                        class="chip-lectura"
                        @click=${() => vm.medicionVm.eliminarLectura(indice, idx)}
                        aria-label=${`Eliminar lectura ${idx + 1} de ${formatearNumeroAr(lect, 3)} ohmios`}
                      >
                        #${idx + 1}: ${formatearNumeroAr(lect, 3)} Ω ×
                      </button>
                    `,
                  )}
                </div>
              `
            : null
        }
      </section>

      <!-- ENTRADAS EN ZONA DE PULGAR -->
      <section class="tarjeta" aria-label="Configuración y carga de lecturas del par">
        <label>
          <strong>Qué par estás midiendo</strong>
          <select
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
        </label>

        <label>
          <strong>Juego de puentes descontado</strong>
          <select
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
        </label>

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
                    class="btn-secundario"
                    @click=${() => vm.medicionVm.agregarLectura(indice, ultimaLectura)}
                  >
                    Repetir (${formatearNumeroAr(ultimaLectura, 3)} Ω)
                  </button>
                `
              : null
          }
          <button
            type="button"
            class="btn-primario"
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
            + Agregar lectura (Ω)
          </button>
        </div>
      </section>
    `;
  }

  /** Renderiza el paso 4: despeje de cada conductor, controles de coherencia y linealidad. */
  private renderizarPasoDespeje(est: EstadoMedicionVm, vm: AppViewModel): TemplateResult {
    const instrumento = vm.equipamientoVm.obtenerInstrumentoActivo();

    return html`
      <section class="tarjeta" aria-label="Despeje individual de conductores">
        <h2>Despeje individual (3 sumas)</h2>
        ${est.errorTriada ? html`<div class="aviso" role="alert">${est.errorTriada}</div>` : null}
        ${
          est.despeje
            ? html`
                <div class="grilla-despeje">
                  ${est.despeje.conductores.map((idCond) => {
                    const resCond = est.despeje?.porConductor[idCond];
                    if (!resCond) return null;
                    return html`
                      <div class="caja-cond">
                        <strong>${etiquetaConductor(idCond)}</strong>
                        <div class="resumen-mono">
                          ${formatearCentroMasMenosAr(resCond.intervaloOhm, 'Ω')}
                        </div>
                        ${
                          resCond.incluyeNoPositivos
                            ? html`<div class="salto">Incluye ≤ 0 Ω (revisar ruido/cero)</div>`
                            : null
                        }
                      </div>
                    `;
                  })}
                </div>

                ${est.despeje.avisos.map((a) => html`<div class="aviso">${a}</div>`)}
                ${est.despeje.conductores.map((idCond) => {
                  const interp = est.interpretacionConductores[idCond];
                  return interp
                    ? html`<ieba-tarjeta-zona .interpretacion=${interp}></ieba-tarjeta-zona>`
                    : null;
                })}

                <button
                  type="button"
                  @click=${() => {
                    if (est.despeje) this.abrirTransparencia([est.despeje.transparencia]);
                  }}
                >
                  Ver fórmula del despeje
                </button>
              `
            : html`
                <p>
                  Cargá al menos una lectura en los 3 pares formando un triángulo cerrado de 3
                  conductores (por ejemplo Línea y Neutro, Línea y Tierra, Neutro y Tierra) para
                  despejar cada conductor individualmente.
                </p>
              `
        }
      </section>

      <!-- CONTROLES DE COHERENCIA -->
      ${
        est.relacionTierraFase || est.simetriaFaseNeutro || est.estimacionLargo
          ? html`
              <section class="tarjeta" aria-label="Controles de coherencia">
                <h2>Controles de coherencia</h2>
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
                        <p>
                          <strong>Largo desde Fase:</strong>
                          ${formatearRangoIntervaloAr(est.estimacionLargo.largoDesdeFaseM, 'm', 1)}
                          ·
                          <strong>Desde Neutro:</strong>
                          ${formatearRangoIntervaloAr(est.estimacionLargo.largoDesdeNeutroM, 'm', 1)}
                        </p>
                        <ieba-tarjeta-zona
                          .interpretacion=${est.estimacionLargo.interpretacion}
                        ></ieba-tarjeta-zona>
                        <button
                          type="button"
                          @click=${() => {
                            if (est.estimacionLargo) {
                              this.abrirTransparencia([est.estimacionLargo.transparencia]);
                            }
                          }}
                        >
                          Ver fórmula de estimación de largo
                        </button>
                      `
                    : null
                }
              </section>
            `
          : null
      }

      <!-- LINEALIDAD EN VARIOS PUNTOS DEL RECORRIDO -->
      <section class="tarjeta" aria-label="Linealidad en varios puntos del recorrido">
        <h2>Linealidad en el recorrido</h2>

        ${est.errorLinealidad ? html`<div class="aviso">${est.errorLinealidad}</div>` : null}
        ${
          est.linealidad
            ? html`
                <p><strong>${est.linealidad.etiquetaZona}:</strong> ${est.linealidad.resumen}</p>
                ${est.linealidad.puntosEvaluados.map(
                  (pt) => html`
                    <div class="fila">
                      <span>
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
                      <p>${h.explicacion}</p>
                      <p><strong>Siguiente medición:</strong> ${h.siguienteMedicion}</p>
                    </div>
                  `,
                )}
                <button
                  type="button"
                  @click=${() => {
                    if (est.linealidad) this.abrirTransparencia([est.linealidad.transparencia]);
                  }}
                >
                  Ver fórmula de linealidad
                </button>
              `
            : html`
                <p>
                  Agregá al menos 2 puntos (recomendado 3 o más) a lo largo del circuito para
                  verificar si la resistencia crece linealmente con la distancia.
                </p>
                ${est.puntosRecorrido.map(
                  (pt) => html`
                    <div class="fila">
                      <span>
                        ${pt.etiqueta} (${pt.modoDistancia === 'acumulada' ? 'acum.' : 'tramo'}
                        ${formatearNumeroAr(pt.distanciaMinM, 1)}–${formatearNumeroAr(pt.distanciaMaxM, 1)}
                        m): ${formatearNumeroAr(pt.resistenciaOhm, 3)} Ω
                      </span>
                      <button
                        type="button"
                        @click=${() => vm.medicionVm.eliminarPuntoRecorrido(pt.id)}
                      >
                        Quitar
                      </button>
                    </div>
                  `,
                )}
              `
        }

        <div class="fila" role="group" aria-label="Modo de ingreso de distancia">
          <button
            type="button"
            class=${est.modoDistanciaDefault === 'acumulada' ? 'paso-btn activo' : 'paso-btn'}
            @click=${() => vm.medicionVm.cambiarModoDistancia('acumulada')}
          >
            Distancia acumulada
          </button>
          <button
            type="button"
            class=${est.modoDistanciaDefault === 'incremental' ? 'paso-btn activo' : 'paso-btn'}
            @click=${() => vm.medicionVm.cambiarModoDistancia('incremental')}
          >
            Tramo incremental
          </button>
        </div>

        <label>
          <span>Etiqueta del punto</span>
          <input
            type="text"
            .value=${this.nuevoPuntoEtiqueta}
            @input=${(ev: Event) => {
              this.nuevoPuntoEtiqueta = (ev.target as HTMLInputElement).value;
            }}
          />
        </label>

        <div class="fila">
          <button
            type="button"
            @click=${() =>
              this.abrirTeclado(
                est.modoDistanciaDefault === 'acumulada'
                  ? 'Distancia mín. desde tablero'
                  : 'Tramo mín.',
                'm',
                this.nuevoPuntoDistMin.toString().replace('.', ','),
                (v) => {
                  this.nuevoPuntoDistMin = v;
                  if (this.nuevoPuntoDistMax < v) this.nuevoPuntoDistMax = v;
                },
              )}
          >
            Dist. mín: ${formatearNumeroAr(this.nuevoPuntoDistMin, 1)} m
          </button>
          <button
            type="button"
            @click=${() =>
              this.abrirTeclado(
                est.modoDistanciaDefault === 'acumulada'
                  ? 'Distancia máx. desde tablero'
                  : 'Tramo máx.',
                'm',
                this.nuevoPuntoDistMax.toString().replace('.', ','),
                (v) => {
                  this.nuevoPuntoDistMax = v;
                },
              )}
          >
            Dist. máx: ${formatearNumeroAr(this.nuevoPuntoDistMax, 1)} m
          </button>
          <button
            type="button"
            @click=${() =>
              this.abrirTeclado(
                'Resistencia medida en el punto',
                'Ω',
                this.nuevoPuntoRes.toString().replace('.', ','),
                (v) => {
                  this.nuevoPuntoRes = v;
                },
              )}
          >
            R: ${formatearNumeroAr(this.nuevoPuntoRes, 3)} Ω
          </button>
        </div>

        <button
          type="button"
          class="btn-primario"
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
          + Agregar punto al recorrido
        </button>
      </section>
    `;
  }

  /** Renderiza el asistente completo de medición guiada. */
  override render(): TemplateResult {
    const est = this.estadoMedicion;
    const vm = this.appVm;
    if (!est || !vm) {
      return html`<div class="contenedor">Cargando medición…</div>`;
    }

    const sistema = vm.circuitoVm.estado.obtener().parametros.sistema;
    const instrumento = vm.equipamientoVm.obtenerInstrumentoActivo();

    const etiquetasPasos: readonly { readonly paso: PasoMedicion; readonly texto: string }[] = [
      { paso: 0, texto: '1. Prep.' },
      { paso: 1, texto: `2. ${est.pares[0].registro.par.a}-${est.pares[0].registro.par.b}` },
      { paso: 2, texto: `3. ${est.pares[1].registro.par.a}-${est.pares[1].registro.par.b}` },
      { paso: 3, texto: `4. ${est.pares[2].registro.par.a}-${est.pares[2].registro.par.b}` },
      { paso: 4, texto: '5. Despeje' },
    ];

    return html`
      <div class="contenedor">
        <!-- INDICADOR DE PASOS + WAKE LOCK -->
        <div class="fila">
          <nav class="barra-pasos" aria-label="Pasos de medición guiada">
            ${etiquetasPasos.map(
              (item) => html`
                <button
                  type="button"
                  class=${`paso-btn ${est.pasoActual === item.paso ? 'activo' : ''}`}
                  aria-current=${est.pasoActual === item.paso ? 'step' : 'false'}
                  @click=${() => vm.medicionVm.irAPaso(item.paso)}
                >
                  ${item.texto}
                </button>
              `,
            )}
          </nav>
          ${
            this.pantallaActivaSoportada
              ? html`
                  <button
                    type="button"
                    @click=${() => {
                      void vm.alternarPantallaActiva();
                    }}
                    aria-pressed=${this.pantallaActiva ? 'true' : 'false'}
                  >
                    ${this.pantallaActiva ? 'Pantalla encendida: Sí' : 'Pantalla encendida: No'}
                  </button>
                `
              : null
          }
        </div>

        <!-- CONTENIDO DEL PASO ACTUAL -->
        ${
          est.pasoActual === 0
            ? html`
                <section
                  class=${`alerta-seguridad ${est.desenergizadoVerificado ? 'confirmada' : ''}`}
                  aria-label="Verificación de seguridad previa"
                >
                  <h2>Antes de medir: circuito desenergizado</h2>
                  <p>
                    Estas mediciones de resistencia de lazo se realizan SIEMPRE con el circuito
                    desenergizado, seccionado y tras verificar ausencia de tensión con instrumento
                    adecuado.
                  </p>
                  <button
                    type="button"
                    class="btn-primario"
                    aria-pressed=${est.desenergizadoVerificado ? 'true' : 'false'}
                    @click=${() =>
                      vm.medicionVm.establecerDesenergizadoVerificado(!est.desenergizadoVerificado)}
                  >
                    ${
                      est.desenergizadoVerificado
                        ? '✓ Circuito desenergizado verificado'
                        : 'Confirmar circuito desenergizado'
                    }
                  </button>
                </section>

                <section class="tarjeta" aria-label="Instrumento y tríada de pares">
                  <h3>Equipo activo y tríada a medir</h3>
                  <p>
                    <strong>Instrumento:</strong> ${instrumento.nombre}
                    (${instrumento.tipoConexion === '2_hilos' ? '2 hilos' : '4 hilos'}, res.
                    ${formatearNumeroAr(instrumento.resolucionOhm, 3)} Ω)
                  </p>
                  <p>
                    Elegí qué pares vas a medir (en cada paso podés cambiar cualquier par y qué
                    juego de puentes usaste):
                  </p>

                  ${
                    sistema === 'trifasico'
                      ? html`
                          <div class="fila">
                            <button
                              type="button"
                              @click=${() => vm.medicionVm.aplicarTriada('L1', 'N', 'PE')}
                            >
                              Tríada L1 · N · PE
                            </button>
                            <button
                              type="button"
                              @click=${() => vm.medicionVm.aplicarTriada('L1', 'L2', 'PE')}
                            >
                              Tríada L1 · L2 · PE
                            </button>
                            <button
                              type="button"
                              @click=${() => vm.medicionVm.aplicarTriada('L1', 'L2', 'L3')}
                            >
                              Tríada L1 · L2 · L3
                            </button>
                          </div>
                        `
                      : html`
                          <p>
                            Tríada seleccionada:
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
          class="zona-navegacion-inferior"
          @pointerdown=${this.inicioSwipeBarra}
          @pointerup=${this.finSwipeBarra}
        >
          <div class=${`fila ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
            <button
              type="button"
              class="btn-secundario"
              ?disabled=${est.pasoActual === 0}
              @click=${() => vm.medicionVm.retrocederPaso()}
            >
              ← Paso anterior
            </button>
            <button
              type="button"
              class="btn-primario"
              ?disabled=${est.pasoActual === 4}
              @click=${() => vm.medicionVm.avanzarPaso()}
            >
              ${est.pasoActual === 3 ? 'Ver despeje →' : 'Siguiente paso →'}
            </button>
          </div>
          <span class="pista-gesto">
            Atajo opcional: deslizá horizontalmente sobre esta barra para cambiar de paso.
          </span>
        </div>
      </div>
    `;
  }
}

if (!customElements.get('ieba-vista-medicion')) {
  customElements.define('ieba-vista-medicion', IebaVistaMedicion);
}
