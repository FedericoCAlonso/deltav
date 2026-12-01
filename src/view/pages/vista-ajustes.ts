import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { formatearNumeroAr } from '../../model/core/formato.js';
import type { UmbralesDecision } from '../../model/core/tipos.js';
import { MODULOS_REGISTRADOS } from '../../model/modulos/registro.js';
import type { TablaNormativaVersionada } from '../../model/modulos/lazo-caida/tablas.js';
import type { ManoDominante, TemaVisual } from '../../model/repositorios/interfaces.js';
import type { AppViewModel, EstadoAppVm } from '../../viewmodel/app-vm.js';
import type { EstadoEvaluacionArcoVm } from '../../viewmodel/evaluacion-arco-vm.js';
import type { EstadoTablasVm } from '../../viewmodel/tablas-vm.js';
import '../components/control-arco.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Vista declarativa de Ajustes: tema (claro/oscuro/sol directo), mano diestra/zurda,
 * tablas normativas AEA 90364 editables y marcadas «a verificar», umbrales editables,
 * constantes físicas, respaldo JSON offline y banco de pruebas del control en arco experimental.
 */
export class IebaVistaAjustes extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    appVm: { attribute: false },
    estadoApp: { state: true },
    estadoTablas: { state: true },
    estadoEval: { state: true },
    valorArcoEnsayo: { state: true },
  };

  /** Estilos Material 3 legibles con objetivos táctiles >= 48 dp. */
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

      h2,
      h3 {
        margin: 0;
        font-size: 1.02rem;
      }

      p {
        margin: 0;
        font-size: 0.9rem;
        line-height: 1.4;
      }

      .fila {
        display: flex;
        gap: var(--ieba-touch-gap);
        flex-wrap: wrap;
        align-items: center;
      }

      .grilla {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(155px, 1fr));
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
        text-align: left;
        min-height: var(--ieba-touch-primary);
      }

      .btn-campo small {
        font-size: 0.76rem;
        color: var(--md-sys-color-on-surface-variant);
      }

      .btn-campo span {
        font-family: var(--md-sys-typescale-mono);
        font-size: 0.98rem;
      }

      .badge-verificar {
        display: inline-block;
        padding: 4px 10px;
        border-radius: var(--md-sys-shape-full);
        background: var(--md-sys-color-warn-container);
        color: var(--md-sys-color-on-warn-container);
        border: 1px solid var(--md-sys-color-warn);
        font-size: 0.78rem;
        font-weight: 800;
      }

      .badge-ok {
        display: inline-block;
        padding: 4px 10px;
        border-radius: var(--md-sys-shape-full);
        background: var(--md-sys-color-ok-container);
        color: var(--md-sys-color-on-ok-container);
        border: 1px solid var(--md-sys-color-ok);
        font-size: 0.78rem;
        font-weight: 800;
      }

      input[type='text'] {
        width: 100%;
        min-height: var(--ieba-touch-min);
        padding: 8px 12px;
        border-radius: var(--md-sys-shape-medium);
        border: 1px solid var(--md-sys-color-outline);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
        font-size: 0.92rem;
      }

      .fila-tabla {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        padding: 8px;
        border-radius: var(--md-sys-shape-small);
        background: var(--md-sys-color-surface);
        border: 1px solid var(--md-sys-color-outline-variant);
      }

      .mono {
        font-family: var(--md-sys-typescale-mono);
        font-weight: 700;
      }

      .oculto {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
      }
    `,
  ];

  /** Referencia al ViewModel raíz. */
  declare appVm: AppViewModel | null;
  /** Instantánea de estado global. */
  declare estadoApp: EstadoAppVm | null;
  /** Instantánea de tablas normativas. */
  declare estadoTablas: EstadoTablasVm | null;
  /** Instantánea del banco de pruebas comparativo del arco. */
  declare estadoEval: EstadoEvaluacionArcoVm | null;
  /** Valor en curso del arco durante un ensayo comparativo. */
  declare valorArcoEnsayo: number;

  /** Canceladores de suscripciones a los ViewModels. */
  private cancelarSubs: Array<() => void> = [];

  /** Inicializa valores por defecto. */
  constructor() {
    super();
    this.appVm = null;
    this.estadoApp = null;
    this.estadoTablas = null;
    this.estadoEval = null;
    this.valorArcoEnsayo = 0.5;
  }

  /** Suscribe la vista a los ViewModels relevantes. */
  protected override willUpdate(cambiadas: Map<string, unknown>): void {
    if (cambiadas.has('appVm')) {
      for (const fn of this.cancelarSubs) fn();
      this.cancelarSubs = [];
      if (this.appVm) {
        this.estadoApp = this.appVm.estado.obtener();
        this.estadoTablas = this.appVm.tablasVm.estado.obtener();
        this.estadoEval = this.appVm.evaluacionArcoVm.estado.obtener();
        this.cancelarSubs.push(
          this.appVm.estado.suscribir((s) => {
            this.estadoApp = s;
          }),
          this.appVm.tablasVm.estado.suscribir((s) => {
            this.estadoTablas = s;
          }),
          this.appVm.evaluacionArcoVm.estado.suscribir((s) => {
            this.estadoEval = s;
          }),
        );
      }
    }
  }

  /** Limpia suscripciones al desmontar. */
  override disconnectedCallback(): void {
    super.disconnectedCallback();
    for (const fn of this.cancelarSubs) fn();
    this.cancelarSubs = [];
  }

  /** Abre el teclado numérico inferior para editar un valor numérico. */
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

  /** Exporta la copia de respaldo JSON como descarga local 100 % offline. */
  private async descargarRespaldo(): Promise<void> {
    const json = await this.appVm?.exportarRespaldoJson();
    if (!json) return;
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `ieba-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    enlace.click();
    URL.revokeObjectURL(url);
    this.appVm?.mostrarSnackbar('Copia de respaldo JSON exportada.');
  }

  /** Lee un archivo JSON elegido por el usuario y lo importa a través del ViewModel. */
  private async manejarArchivoImportar(ev: Event): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) return;
    const texto = await archivo.text();
    await this.appVm?.importarRespaldoJson(texto);
    input.value = '';
  }

  /** Edita un umbral de decisión mediante teclado numérico. */
  private editarUmbral(
    etiqueta: string,
    unidad: string,
    actual: number,
    clave: keyof UmbralesDecision,
  ): void {
    this.abrirTeclado(etiqueta, unidad, actual.toString().replace('.', ','), (valor) => {
      void this.appVm?.actualizarUmbrales({ [clave]: valor });
    });
  }

  /** Renderiza una tabla normativa versionada con fuente y estado de verificación. */
  private renderizarTabla(tabla: TablaNormativaVersionada, vm: AppViewModel): TemplateResult {
    return html`
      <article class="tarjeta">
        <div class="fila">
          <h3>${tabla.nombre} (v${tabla.version})</h3>
          <span class=${tabla.estado === 'verificado_usuario' ? 'badge-ok' : 'badge-verificar'}>
            ${tabla.estado === 'verificado_usuario' ? 'Verificado por usuario' : 'A verificar'}
          </span>
        </div>

        <label>
          <span>Fuente normativa</span>
          <input
            type="text"
            .value=${tabla.fuente}
            @change=${(ev: Event) => {
              const nuevaFuente = (ev.target as HTMLInputElement).value;
              void vm.tablasVm.cambiarEstadoVerificacion(tabla.id, tabla.estado, nuevaFuente);
            }}
          />
        </label>

        ${tabla.filas.map(
          (fila) => html`
            <div class="fila-tabla">
              <div>
                <strong>${fila.etiqueta}</strong>
                <div class="mono">
                  ${
                    fila.valor === null
                      ? 'Sin cargar (a verificar)'
                      : `${formatearNumeroAr(fila.valor, 2)} ${fila.unidad}`
                  }
                </div>
              </div>
              <button
                type="button"
                @click=${() =>
                  this.abrirTeclado(
                    fila.etiqueta,
                    fila.unidad,
                    fila.valor !== null ? fila.valor.toString().replace('.', ',') : '',
                    (val) => {
                      void vm.tablasVm.editarFila(tabla.id, fila.clave, val);
                    },
                  )}
              >
                Editar
              </button>
            </div>
          `,
        )}

        <button
          type="button"
          class=${tabla.estado === 'verificado_usuario' ? '' : 'activo'}
          @click=${() => {
            const proximo =
              tabla.estado === 'verificado_usuario' ? 'a_verificar' : 'verificado_usuario';
            void vm.tablasVm.cambiarEstadoVerificacion(tabla.id, proximo, tabla.fuente);
          }}
        >
          ${
            tabla.estado === 'verificado_usuario'
              ? 'Volver a marcar «a verificar»'
              : 'Confirmar valores con mi fuente AEA 90364'
          }
        </button>
      </article>
    `;
  }

  /** Renderiza todas las secciones de configuración, tablas y pruebas experimentales. */
  override render(): TemplateResult {
    const app = this.estadoApp;
    const tablas = this.estadoTablas;
    const evalArco = this.estadoEval;
    const vm = this.appVm;
    if (!app || !tablas || !evalArco || !vm) {
      return html`<div class="contenedor">Cargando ajustes…</div>`;
    }

    const { ajustes } = app;
    const temas: readonly { readonly id: TemaVisual; readonly label: string }[] = [
      { id: 'claro', label: 'Claro' },
      { id: 'oscuro', label: 'Oscuro' },
      { id: 'sol', label: 'Sol directo (alto contraste)' },
    ];
    const manos: readonly { readonly id: ManoDominante; readonly label: string }[] = [
      { id: 'derecha', label: 'Mano derecha' },
      { id: 'izquierda', label: 'Mano izquierda' },
    ];

    return html`
      <div class="contenedor">
        <!-- APARIENCIA Y UNA SOLA MANO -->
        <section class="tarjeta" aria-label="Apariencia y uso con una mano">
          <h2>Pantalla y ergonomía</h2>
          <div class="fila" role="group" aria-label="Tema visual">
            ${temas.map(
              (t) => html`
                <button
                  type="button"
                  class=${ajustes.tema === t.id ? 'activo' : ''}
                  aria-pressed=${ajustes.tema === t.id ? 'true' : 'false'}
                  @click=${() => {
                    void vm.cambiarTema(t.id);
                  }}
                >
                  ${t.label}
                </button>
              `,
            )}
          </div>

          <div class="fila" role="group" aria-label="Mano dominante">
            ${manos.map(
              (m) => html`
                <button
                  type="button"
                  class=${ajustes.mano === m.id ? 'activo' : ''}
                  aria-pressed=${ajustes.mano === m.id ? 'true' : 'false'}
                  @click=${() => {
                    void vm.cambiarMano(m.id);
                  }}
                >
                  ${m.label}
                </button>
              `,
            )}
          </div>
          <p>
            Almacenamiento persistente del navegador:
            <strong>${app.almacenamientoPersistente ? 'Otorgado' : 'Estándar'}</strong>.
          </p>
        </section>

        <!-- CONSTANTES FÍSICAS Y UMBRALES EDITABLES -->
        <section class="tarjeta" aria-label="Constantes físicas y umbrales de decisión">
          <h2>Constantes de materiales y umbrales</h2>
          <div class="grilla">
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.abrirTeclado(
                  'Resistividad Cobre a 20 °C',
                  'Ω·mm²/m',
                  ajustes.constantesMaterial.cobre.rho20OhmMm2PorM.toString().replace('.', ','),
                  (v) => {
                    void vm.actualizarConstantesMaterial('cobre', { rho20OhmMm2PorM: v });
                  },
                )}
            >
              <small>ρ₂₀ Cobre</small>
              <span
                >${formatearNumeroAr(ajustes.constantesMaterial.cobre.rho20OhmMm2PorM, 4)}
                Ω·mm²/m</span
              >
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.abrirTeclado(
                  'Coef. temperatura α₂₀ Cobre',
                  '°C⁻¹',
                  ajustes.constantesMaterial.cobre.alpha20PorC.toString().replace('.', ','),
                  (v) => {
                    void vm.actualizarConstantesMaterial('cobre', { alpha20PorC: v });
                  },
                )}
            >
              <small>α₂₀ Cobre</small>
              <span
                >${formatearNumeroAr(ajustes.constantesMaterial.cobre.alpha20PorC, 5)} °C⁻¹</span
              >
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.editarUmbral(
                  'Margen de compatibilidad',
                  '%',
                  ajustes.umbrales.margenCompatibilidadPorcentaje,
                  'margenCompatibilidadPorcentaje',
                )}
            >
              <small>Margen compatibilidad</small>
              <span
                >±${formatearNumeroAr(ajustes.umbrales.margenCompatibilidadPorcentaje, 1)} %</span
              >
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.editarUmbral(
                  'Tolerancia relación R_PE/R_F',
                  '%',
                  ajustes.umbrales.toleranciaRelacionTierraFasePorcentaje,
                  'toleranciaRelacionTierraFasePorcentaje',
                )}
            >
              <small>Tol. R_PE / R_F</small>
              <span
                >±${formatearNumeroAr(ajustes.umbrales.toleranciaRelacionTierraFasePorcentaje, 1)}
                %</span
              >
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.editarUmbral(
                  'Alerta deriva de puente',
                  '%',
                  ajustes.umbrales.derivaPuentePorcentaje,
                  'derivaPuentePorcentaje',
                )}
            >
              <small>Alerta deriva puente</small>
              <span>${formatearNumeroAr(ajustes.umbrales.derivaPuentePorcentaje, 1)} %</span>
            </button>
            <button
              type="button"
              class="btn-campo"
              @click=${() =>
                this.editarUmbral(
                  'R² mínimo linealidad',
                  '',
                  ajustes.umbrales.r2MinimoLinealidad,
                  'r2MinimoLinealidad',
                )}
            >
              <small>R² mínimo linealidad</small>
              <span>${formatearNumeroAr(ajustes.umbrales.r2MinimoLinealidad, 2)}</span>
            </button>
          </div>
        </section>

        <!-- TABLAS NORMATIVAS AEA 90364 -->
        <section class="tarjeta" aria-label="Tablas normativas versionadas">
          <h2>Tablas normativas (AEA 90364)</h2>
          <p>
            Esta aplicación no inventa valores normativos. Cada tabla nace marcada como «A
            verificar» hasta que cargues o confirmes los valores desde tu ejemplar vigente.
          </p>
          ${tablas.tablas.map((t) => this.renderizarTabla(t, vm))}
        </section>

        <!-- EXPERIMENTAL: CONTROL EN ARCO + EVALUACIÓN COMPARATIVA -->
        <section class="tarjeta" aria-label="Componente experimental control en arco">
          <h2>Experimental: control en arco</h2>
          <p>
            Desactivado por defecto. Probá primero el ensayo comparativo abajo para medir si mejora
            o empeora tu velocidad y precisión respecto del teclado numérico antes de usarlo en
            obra.
          </p>
          <button
            type="button"
            class=${ajustes.controlArcoHabilitado ? 'activo' : ''}
            aria-pressed=${ajustes.controlArcoHabilitado ? 'true' : 'false'}
            @click=${() => {
              void vm.alternarControlArco(!ajustes.controlArcoHabilitado);
            }}
          >
            ${
              ajustes.controlArcoHabilitado
                ? 'Control en arco en Medición: Activado'
                : 'Control en arco en Medición: Desactivado'
            }
          </button>

          <h3>Prueba comparativa interna (teclado vs arco)</h3>
          <div class="fila">
            <button
              type="button"
              @click=${() => {
                vm.evaluacionArcoVm.iniciarEnsayo('teclado');
                const obj = vm.evaluacionArcoVm.estado.obtener().valorObjetivo;
                this.abrirTeclado(`Objetivo: ${formatearNumeroAr(obj, 2)} Ω`, 'Ω', '', (val) => {
                  void vm.evaluacionArcoVm.confirmarValor(val);
                });
              }}
            >
              Probar con teclado
            </button>
            <button
              type="button"
              @click=${() => {
                vm.evaluacionArcoVm.iniciarEnsayo('arco');
                this.valorArcoEnsayo = 0.5;
              }}
            >
              Probar con arco
            </button>
          </div>

          ${
            evalArco.enCurso && evalArco.metodoActual === 'arco'
              ? html`
                  <p class="mono">
                    Objetivo a ingresar: ${formatearNumeroAr(evalArco.valorObjetivo, 2)} Ω
                  </p>
                  <ieba-control-arco
                    etiqueta="Ensayo control en arco"
                    unidad="Ω"
                    .min=${0}
                    .max=${2}
                    .paso=${0.01}
                    .valor=${this.valorArcoEnsayo}
                    .mano=${ajustes.mano}
                    @cambio-valor=${(ev: CustomEvent<{ valor: number }>) => {
                      this.valorArcoEnsayo = ev.detail.valor;
                    }}
                    @confirmar=${(ev: CustomEvent<{ valor: number }>) => {
                      void vm.evaluacionArcoVm.confirmarValor(ev.detail.valor);
                    }}
                    @usar-teclado=${() => {
                      this.abrirTeclado(
                        `Objetivo: ${formatearNumeroAr(evalArco.valorObjetivo, 2)} Ω`,
                        'Ω',
                        '',
                        (val) => {
                          void vm.evaluacionArcoVm.confirmarValor(val);
                        },
                      );
                    }}
                  ></ieba-control-arco>
                `
              : null
          }

          <p class="mono">
            Teclado (${evalArco.resumen.ensayosTeclado}):
            ${
              evalArco.resumen.tiempoMedioTecladoMs !== null
                ? `${formatearNumeroAr(evalArco.resumen.tiempoMedioTecladoMs / 1000, 2)} s · error medio ${formatearNumeroAr(evalArco.resumen.errorMedioTeclado ?? 0, 3)} Ω`
                : 'sin ensayos'
            }
          </p>
          <p class="mono">
            Arco (${evalArco.resumen.ensayosArco}):
            ${
              evalArco.resumen.tiempoMedioArcoMs !== null
                ? `${formatearNumeroAr(evalArco.resumen.tiempoMedioArcoMs / 1000, 2)} s · error medio ${formatearNumeroAr(evalArco.resumen.errorMedioArco ?? 0, 3)} Ω`
                : 'sin ensayos'
            }
          </p>
        </section>

        <!-- COPIA DE RESPALDO JSON OFFLINE -->
        <section class="tarjeta" aria-label="Copia de respaldo JSON">
          <h2>Copia de respaldo offline (JSON)</h2>
          <div class="fila">
            <button type="button" class="activo" @click=${() => void this.descargarRespaldo()}>
              Exportar respaldo JSON
            </button>
            <button
              type="button"
              @click=${() => {
                this.shadowRoot?.querySelector<HTMLInputElement>('#input-importar')?.click();
              }}
            >
              Importar respaldo JSON
            </button>
            <input
              id="input-importar"
              class="oculto"
              type="file"
              accept="application/json,.json"
              @change=${(ev: Event) => void this.manejarArchivoImportar(ev)}
            />
          </div>
        </section>

        <!-- ARQUITECTURA MODULAR -->
        <section class="tarjeta" aria-label="Módulos de la arquitectura">
          <h2>Módulos de Calculadora eléctrica IEBA</h2>
          ${MODULOS_REGISTRADOS.map(
            (m) => html`
              <div class="fila-tabla">
                <div>
                  <strong>${m.nombre}</strong>
                  <p>${m.descripcion}</p>
                </div>
                <span class=${m.estado === 'activo' ? 'badge-ok' : 'badge-verificar'}>
                  ${m.estado === 'activo' ? 'v1 Activo' : 'Planificado'}
                </span>
              </div>
            `,
          )}
        </section>
      </div>
    `;
  }
}

if (!customElements.get('ieba-vista-ajustes')) {
  customElements.define('ieba-vista-ajustes', IebaVistaAjustes);
}
