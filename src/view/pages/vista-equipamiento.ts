import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { formatearNumeroAr } from '../../model/core/formato.js';
import type { PerfilInstrumento } from '../../model/modulos/lazo-caida/instrumento.js';
import type { JuegoPuente, TipoJuegoPuente } from '../../model/modulos/lazo-caida/puentes.js';
import type { ManoDominante } from '../../model/repositorios/interfaces.js';
import type { AppViewModel } from '../../viewmodel/app-vm.js';
import type { EstadoEquipamientoVm } from '../../viewmodel/equipamiento-vm.js';
import '../components/hoja-inferior.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Vista declarativa de Equipamiento: administra perfiles de instrumento (2/4 hilos, exactitud,
 * resolución, corriente de ensayo, cero) y calibración con historial y alertas de deriva
 * de cada juego de puentes (ficha, cocodrilos, terminales).
 */
export class IebaVistaEquipamiento extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    appVm: { attribute: false },
    mano: { type: String },
    estadoEq: { state: true },
    puenteCalibrando: { state: true },
    lecturasCalibracion: { state: true },
    patronDescripcion: { state: true },
    puenteHistorial: { state: true },
    nuevoNombrePuente: { state: true },
    nuevoTipoPuente: { state: true },
  };

  /** Estilos M3 legibles en obra y compatibles con CSP estricta. */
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

      .tarjeta {
        padding: 14px;
        border-radius: var(--md-sys-shape-large);
        background: var(--md-sys-color-surface-container-low);
        border: 1px solid var(--md-sys-color-outline-variant);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .tarjeta.activo {
        border: 2px solid var(--md-sys-color-primary);
      }

      .alerta {
        padding: 10px 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-warn-container);
        color: var(--md-sys-color-on-warn-container);
        border: 1px solid var(--md-sys-color-warn);
        font-size: 0.88rem;
        font-weight: 700;
      }

      .ok {
        padding: 8px 10px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-ok-container);
        color: var(--md-sys-color-on-ok-container);
        font-size: 0.86rem;
        font-weight: 600;
      }

      h2,
      h3 {
        margin: 0;
        font-size: 1.02rem;
      }

      p {
        margin: 0;
        font-size: 0.9rem;
      }

      .grilla {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
        gap: var(--ieba-touch-gap);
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
        padding: 8px 12px;
        border-radius: var(--md-sys-shape-medium);
        border: 1px solid var(--md-sys-color-outline);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
        font-weight: 700;
        cursor: pointer;
        touch-action: manipulation;
      }

      .btn-primario {
        min-height: var(--ieba-touch-primary);
        background: var(--md-sys-color-primary);
        color: var(--md-sys-color-on-primary);
        border-color: var(--md-sys-color-primary);
        flex: 2;
      }

      .btn-campo {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        text-align: left;
        min-height: var(--ieba-touch-primary);
      }

      .btn-campo small {
        font-size: 0.76rem;
        color: var(--md-sys-color-on-surface-variant);
      }

      .btn-campo span {
        font-family: var(--md-sys-typescale-mono);
        font-size: 1rem;
      }

      input[type='text'],
      select {
        width: 100%;
        min-height: var(--ieba-touch-min);
        padding: 8px 12px;
        border-radius: var(--md-sys-shape-medium);
        border: 1px solid var(--md-sys-color-outline);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
        font-size: 0.95rem;
      }

      .mono {
        font-family: var(--md-sys-typescale-mono);
        font-weight: 700;
      }

      .hist-item {
        padding: 10px;
        border-radius: var(--md-sys-shape-medium);
        border: 1px solid var(--md-sys-color-outline-variant);
        margin-bottom: 8px;
        font-size: 0.88rem;
      }
    `,
  ];

  /** Referencia al ViewModel raíz. */
  declare appVm: AppViewModel | null;
  /** Preferencia de mano. */
  declare mano: ManoDominante;
  /** Instantánea del estado de equipamiento. */
  declare estadoEq: EstadoEquipamientoVm | null;
  /** Puente seleccionado actualmente para registrar calibración sobre patrón. */
  declare puenteCalibrando: JuegoPuente | null;
  /** Lecturas acumuladas durante una calibración en curso. */
  declare lecturasCalibracion: readonly number[];
  /** Descripción del patrón usado en la calibración actual. */
  declare patronDescripcion: string;
  /** Puente seleccionado para visualizar historial en hoja inferior. */
  declare puenteHistorial: JuegoPuente | null;
  /** Nombre del nuevo juego de puentes a crear. */
  declare nuevoNombrePuente: string;
  /** Tipo del nuevo juego de puentes a crear. */
  declare nuevoTipoPuente: TipoJuegoPuente;

  /** Cancelador de suscripción al ViewModel. */
  private cancelarSuscripcion: (() => void) | null = null;

  /** Inicializa valores por defecto. */
  constructor() {
    super();
    this.appVm = null;
    this.mano = 'derecha';
    this.estadoEq = null;
    this.puenteCalibrando = null;
    this.lecturasCalibracion = [];
    this.patronDescripcion = 'Barra / toma patrón de referencia';
    this.puenteHistorial = null;
    this.nuevoNombrePuente = '';
    this.nuevoTipoPuente = 'ficha';
  }

  /** Suscribe la vista al ViewModel de equipamiento. */
  protected override willUpdate(cambiadas: Map<string, unknown>): void {
    if (cambiadas.has('appVm')) {
      this.cancelarSuscripcion?.();
      this.cancelarSuscripcion = null;
      if (this.appVm) {
        this.estadoEq = this.appVm.equipamientoVm.estado.obtener();
        this.cancelarSuscripcion = this.appVm.equipamientoVm.estado.suscribir((nuevo) => {
          this.estadoEq = nuevo;
        });
      }
    }
  }

  /** Cancela suscripción al desmontar. */
  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.cancelarSuscripcion?.();
  }

  /** Solicita abrir el teclado numérico inferior. */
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

  /** Actualiza un campo numérico del instrumento activo y persiste. */
  private editarInstrumentoCampo(
    perfil: PerfilInstrumento,
    etiqueta: string,
    unidad: string,
    actual: number,
    clave: keyof PerfilInstrumento,
  ): void {
    this.abrirTeclado(etiqueta, unidad, actual.toString().replace('.', ','), (valor) => {
      const actualizado: PerfilInstrumento = { ...perfil, [clave]: valor };
      void this.appVm?.equipamientoVm.guardarInstrumento(actualizado);
    });
  }

  /** Renderiza perfiles de instrumento y calibración de juegos de puentes. */
  override render(): TemplateResult {
    const eq = this.estadoEq;
    const vm = this.appVm;
    if (!eq || !vm) {
      return html`<div class="contenedor">Cargando equipamiento…</div>`;
    }

    const activo = vm.equipamientoVm.obtenerInstrumentoActivo();

    return html`
      <div class="contenedor">
        <!-- SECCIÓN 1: PERFIL DE INSTRUMENTO -->
        <section class="tarjeta activo" aria-label="Perfil del instrumento activo">
          <h2>Perfil de instrumento</h2>

          <label>
            <span>Instrumento seleccionado</span>
            <select
              aria-label="Seleccionar perfil de instrumento"
              .value=${activo.id}
              @change=${(ev: Event) => {
                void vm.equipamientoVm.seleccionarInstrumento(
                  (ev.target as HTMLSelectElement).value,
                );
              }}
            >
              ${eq.instrumentos.map(
                (i) => html`
                  <option value=${i.id} ?selected=${i.id === activo.id}>
                    ${i.nombre} (${i.tipoConexion === '2_hilos' ? '2 hilos' : '4 hilos'})
                  </option>
                `,
              )}
            </select>
          </label>

          <label>
            <span>Nombre del perfil</span>
            <input
              type="text"
              .value=${activo.nombre}
              @change=${(ev: Event) => {
                void vm.equipamientoVm.guardarInstrumento({
                  ...activo,
                  nombre: (ev.target as HTMLInputElement).value.trim() || activo.nombre,
                });
              }}
            />
          </label>

          <div class="fila" role="group" aria-label="Tipo de conexión">
            <button
              type="button"
              class=${activo.tipoConexion === '2_hilos' ? 'btn-primario' : ''}
              @click=${() => {
                void vm.equipamientoVm.guardarInstrumento({ ...activo, tipoConexion: '2_hilos' });
              }}
            >
              2 hilos (con cero)
            </button>
            <button
              type="button"
              class=${activo.tipoConexion === '4_hilos' ? 'btn-primario' : ''}
              @click=${() => {
                void vm.equipamientoVm.guardarInstrumento({ ...activo, tipoConexion: '4_hilos' });
              }}
            >
              4 hilos (Kelvin)
            </button>
          </div>

          <div class="grilla">
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.editarInstrumentoCampo(
                  activo,
                  'Resolución del instrumento',
                  'Ω',
                  activo.resolucionOhm,
                  'resolucionOhm',
                )}
            >
              <small>Resolución</small>
              <span>${formatearNumeroAr(activo.resolucionOhm, 4)} Ω</span>
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.editarInstrumentoCampo(
                  activo,
                  'Exactitud (% de lectura)',
                  '%',
                  activo.exactitudPorcentaje,
                  'exactitudPorcentaje',
                )}
            >
              <small>Exactitud (% lect.)</small>
              <span>±${formatearNumeroAr(activo.exactitudPorcentaje, 2)} %</span>
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.editarInstrumentoCampo(
                  activo,
                  'Exactitud (dígitos)',
                  'díg.',
                  activo.exactitudDigitos,
                  'exactitudDigitos',
                )}
            >
              <small>Exactitud (dígitos)</small>
              <span>+${formatearNumeroAr(activo.exactitudDigitos, 0)} díg.</span>
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.editarInstrumentoCampo(
                  activo,
                  'Corriente de ensayo',
                  'mA',
                  activo.corrienteEnsayoMa,
                  'corrienteEnsayoMa',
                )}
            >
              <small>Corriente de ensayo</small>
              <span>${formatearNumeroAr(activo.corrienteEnsayoMa, 0)} mA</span>
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.editarInstrumentoCampo(
                  activo,
                  'Valor de cero medido',
                  'Ω',
                  activo.valorCeroOhm,
                  'valorCeroOhm',
                )}
            >
              <small>Valor de cero</small>
              <span>${formatearNumeroAr(activo.valorCeroOhm, 3)} Ω</span>
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.editarInstrumentoCampo(
                  activo,
                  'Deriva estimada de cero (2 hilos)',
                  'Ω',
                  activo.derivaCeroOhm,
                  'derivaCeroOhm',
                )}
            >
              <small>Deriva del cero</small>
              <span>±${formatearNumeroAr(activo.derivaCeroOhm, 3)} Ω</span>
            </button>
          </div>

          <div class=${`fila ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
            <button
              type="button"
              @click=${() => {
                const copia: PerfilInstrumento = {
                  ...activo,
                  id: `inst-${Date.now()}`,
                  nombre: `Perfil nuevo ${eq.instrumentos.length + 1}`,
                };
                void vm.equipamientoVm
                  .guardarInstrumento(copia)
                  .then(() => vm.equipamientoVm.seleccionarInstrumento(copia.id));
              }}
            >
              + Nuevo perfil
            </button>
            ${
              eq.instrumentos.length > 1
                ? html`
                    <button
                      type="button"
                      @click=${() => {
                        void vm.equipamientoVm.eliminarInstrumento(activo.id);
                      }}
                    >
                      Eliminar perfil
                    </button>
                  `
                : null
            }
          </div>
        </section>

        <!-- SECCIÓN 2: CALIBRACIÓN DE JUEGOS DE PUENTES -->
        <section class="tarjeta" aria-label="Juegos de puentes calibrables">
          <h2>Juegos de puentes (calibración sobre patrón)</h2>
          <p>
            Cada juego (ficha, cocodrilos o terminales) registra su resistencia y dispersión sobre
            barra o toma patrón, guardando historial y avisando cuando deriva del valor original.
          </p>

          ${eq.puentes.map((puente) => {
            const deriva = eq.derivasPorPuente[puente.id];
            return html`
              <article class="tarjeta">
                <h3>${puente.nombre}</h3>
                <p class="mono">
                  Actual: ${formatearNumeroAr(puente.resistenciaActualOhm, 4)} ±
                  ${formatearNumeroAr(puente.dispersionActualOhm, 4)} Ω · Original:
                  ${formatearNumeroAr(puente.resistenciaOriginalOhm, 4)} Ω
                </p>
                ${
                  deriva
                    ? html`
                        <div class=${deriva.alertaDeriva ? 'alerta' : 'ok'}>${deriva.mensaje}</div>
                      `
                    : null
                }
                <div class=${`fila ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
                  <button
                    type="button"
                    class="btn-primario"
                    @click=${() => {
                      this.puenteCalibrando = puente;
                      this.lecturasCalibracion = [];
                    }}
                  >
                    Calibrar sobre patrón
                  </button>
                  <button
                    type="button"
                    @click=${() => {
                      this.puenteHistorial = puente;
                    }}
                  >
                    Historial (${puente.historial.length})
                  </button>
                  <button
                    type="button"
                    @click=${() => {
                      void vm.equipamientoVm.eliminarPuente(puente.id);
                    }}
                  >
                    Eliminar
                  </button>
                </div>
              </article>
            `;
          })}

          <h3>Agregar juego de puentes</h3>
          <div class="fila">
            <input
              type="text"
              placeholder="Ej.: Juego 4 — Cocodrilos cobre"
              .value=${this.nuevoNombrePuente}
              @input=${(ev: Event) => {
                this.nuevoNombrePuente = (ev.target as HTMLInputElement).value;
              }}
            />
            <select
              aria-label="Tipo de juego de puentes"
              .value=${this.nuevoTipoPuente}
              @change=${(ev: Event) => {
                this.nuevoTipoPuente = (ev.target as HTMLSelectElement).value as TipoJuegoPuente;
              }}
            >
              <option value="ficha">Ficha</option>
              <option value="cocodrilos">Cocodrilos</option>
              <option value="terminales">Terminales</option>
              <option value="otro">Otro</option>
            </select>
            <button
              type="button"
              class="btn-primario"
              @click=${() => {
                void vm.equipamientoVm.crearPuente(this.nuevoNombrePuente, this.nuevoTipoPuente);
                this.nuevoNombrePuente = '';
              }}
            >
              + Crear juego
            </button>
          </div>
        </section>

        <!-- HOJA INFERIOR: CALIBRACIÓN DE PUENTE -->
        <ieba-hoja-inferior
          .abierta=${this.puenteCalibrando !== null}
          titulo=${`Calibrar ${this.puenteCalibrando?.nombre ?? ''}`}
          @cerrar=${() => {
            this.puenteCalibrando = null;
          }}
        >
          <div class="contenedor">
            <label>
              <span>Patrón de referencia usado</span>
              <input
                type="text"
                .value=${this.patronDescripcion}
                @input=${(ev: Event) => {
                  this.patronDescripcion = (ev.target as HTMLInputElement).value;
                }}
              />
            </label>
            <p>
              Lecturas cargadas (${this.lecturasCalibracion.length}):
              <span class="mono">
                ${
                  this.lecturasCalibracion.length === 0
                    ? 'ninguna todavía'
                    : this.lecturasCalibracion
                        .map((v) => `${formatearNumeroAr(v, 4)} Ω`)
                        .join(' · ')
                }
              </span>
            </p>
            <div class="fila">
              <button
                type="button"
                @click=${() =>
                  this.abrirTeclado('Lectura sobre patrón', 'Ω', '', (v) => {
                    this.lecturasCalibracion = [...this.lecturasCalibracion, v];
                  })}
              >
                + Agregar lectura (Ω)
              </button>
              <button
                type="button"
                class="btn-primario"
                ?disabled=${this.lecturasCalibracion.length === 0}
                @click=${() => {
                  if (!this.puenteCalibrando) return;
                  void vm.equipamientoVm
                    .calibrarPuente(
                      this.puenteCalibrando.id,
                      this.lecturasCalibracion,
                      this.patronDescripcion,
                    )
                    .then(() => {
                      this.puenteCalibrando = null;
                      this.lecturasCalibracion = [];
                    });
                }}
              >
                Guardar calibración
              </button>
            </div>
          </div>
        </ieba-hoja-inferior>

        <!-- HOJA INFERIOR: HISTORIAL DE PUENTE -->
        <ieba-hoja-inferior
          .abierta=${this.puenteHistorial !== null}
          titulo=${`Historial — ${this.puenteHistorial?.nombre ?? ''}`}
          @cerrar=${() => {
            this.puenteHistorial = null;
          }}
        >
          ${
            (this.puenteHistorial?.historial.length ?? 0) === 0
              ? html`<p>Aún no hay calibraciones registradas en el historial de este juego.</p>`
              : this.puenteHistorial?.historial.map(
                  (reg) => html`
                    <div class="hist-item">
                      <strong>${new Date(reg.fechaIso).toLocaleString('es-AR')}</strong> ·
                      ${reg.patronDescripcion}
                      <div class="mono">
                        ${formatearNumeroAr(reg.valorOhm, 4)} ±
                        ${formatearNumeroAr(reg.dispersionOhm, 4)} Ω (${reg.lecturasOhm.length}
                        lect.)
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

if (!customElements.get('ieba-vista-equipamiento')) {
  customElements.define('ieba-vista-equipamiento', IebaVistaEquipamiento);
}
