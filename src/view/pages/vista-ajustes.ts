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
import { iconoAdvertencia, iconoCheck } from '../components/iconos.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Vista Material 3 de Ajustes: tema (claro/oscuro/sol directo), mano diestra/zurda,
 * tablas normativas AEA 90364 editables y marcadas «A verificar», umbrales editables,
 * constantes físicas, respaldo JSON offline y banco comparativo del control en arco experimental.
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

  /** Estilos Material 3 limpios con tarjetas, botones segmentados y campos Filled. */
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

      .fila {
        display: flex;
        gap: var(--ieba-touch-gap);
        flex-wrap: wrap;
        align-items: center;
      }

      .grilla {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: var(--ieba-touch-gap);
      }

      @media (min-width: 600px) {
        .grilla {
          grid-template-columns: repeat(3, 1fr);
        }
      }

      .subtarjeta {
        padding: 14px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface-container-lowest);
        border: 1px solid var(--md-sys-color-outline-variant);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .fila-tabla {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
        padding: 10px 12px;
        border-radius: var(--md-sys-shape-small);
        background: var(--md-sys-color-surface-container-low);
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

  /**
   * Exporta la copia de respaldo JSON mediante Data URI local (100 % offline y compatible
   * con políticas CSP estrictas en Firefox sin generar bloqueos de `blob:` URL).
   */
  private async descargarRespaldo(): Promise<void> {
    const json = await this.appVm?.exportarRespaldoJson();
    if (!json) return;
    const enlace = document.createElement('a');
    enlace.href = `data:application/json;charset=utf-8,${encodeURIComponent(json)}`;
    enlace.download = `ieba-respaldo-${new Date().toISOString().slice(0, 10)}.json`;
    enlace.click();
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
      <article class="subtarjeta">
        <div class="fila">
          <h3 class="m3-title-small">${tabla.nombre} (v${tabla.version})</h3>
          <span class=${`m3-badge ${tabla.estado === 'verificado_usuario' ? 'ok' : 'warn'}`}>
            ${tabla.estado === 'verificado_usuario' ? iconoCheck() : iconoAdvertencia()}
            ${tabla.estado === 'verificado_usuario' ? 'Verificado por usuario' : 'A verificar'}
          </span>
        </div>

        <div class="m3-field-group">
          <label class="m3-field-label" for=${`fuente-${tabla.id}`}>Fuente normativa</label>
          <input
            id=${`fuente-${tabla.id}`}
            class="m3-input"
            type="text"
            .value=${tabla.fuente}
            @change=${(ev: Event) => {
              const nuevaFuente = (ev.target as HTMLInputElement).value;
              void vm.tablasVm.cambiarEstadoVerificacion(tabla.id, tabla.estado, nuevaFuente);
            }}
          />
        </div>

        ${tabla.filas.map(
          (fila) => html`
            <div class="fila-tabla">
              <div>
                <strong>${fila.etiqueta}</strong>
                <div class="m3-body m3-num">
                  ${
                    fila.valor === null
                      ? 'Sin cargar (a verificar)'
                      : `${formatearNumeroAr(fila.valor, 2)} ${fila.unidad}`
                  }
                </div>
              </div>
              <button
                type="button"
                class="m3-btn m3-btn-tonal"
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
          class=${`m3-btn ${tabla.estado === 'verificado_usuario' ? 'm3-btn-outlined' : 'm3-btn-filled'}`}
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

  /** Renderiza todas las secciones de configuración en estilo Material 3. */
  override render(): TemplateResult {
    const app = this.estadoApp;
    const tablas = this.estadoTablas;
    const evalArco = this.estadoEval;
    const vm = this.appVm;
    if (!app || !tablas || !evalArco || !vm) {
      return html`<div class="contenedor"><p class="m3-body">Cargando ajustes…</p></div>`;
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
        <!-- PANTALLA Y ERGONOMÍA -->
        <section class="m3-card-elevated" aria-label="Apariencia y uso con una mano">
          <h2 class="m3-title-medium">Pantalla y ergonomía</h2>

          <div class="m3-segmented" role="group" aria-label="Tema visual">
            ${temas.map(
              (t) => html`
                <button
                  type="button"
                  aria-pressed=${ajustes.tema === t.id ? 'true' : 'false'}
                  @click=${() => {
                    void vm.cambiarTema(t.id);
                  }}
                >
                  ${ajustes.tema === t.id ? iconoCheck() : null} ${t.label}
                </button>
              `,
            )}
          </div>

          <div class="m3-segmented" role="group" aria-label="Mano dominante">
            ${manos.map(
              (m) => html`
                <button
                  type="button"
                  aria-pressed=${ajustes.mano === m.id ? 'true' : 'false'}
                  @click=${() => {
                    void vm.cambiarMano(m.id);
                  }}
                >
                  ${ajustes.mano === m.id ? iconoCheck() : null} ${m.label}
                </button>
              `,
            )}
          </div>

          <p class="m3-body">
            Almacenamiento persistente:
            <strong>${app.almacenamientoPersistente ? 'Otorgado' : 'Estándar'}</strong>.
          </p>
        </section>

        <!-- CONSTANTES Y UMBRALES -->
        <section class="m3-card" aria-label="Constantes físicas y umbrales de decisión">
          <h2 class="m3-title-medium">Constantes de materiales y umbrales</h2>
          <div class="grilla">
            <button
              type="button"
              class="m3-field-btn"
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
              class="m3-field-btn"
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
              class="m3-field-btn"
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
              class="m3-field-btn"
              @click=${() =>
                this.editarUmbral(
                  'Tolerancia relación R_PE/R_F',
                  '%',
                  ajustes.umbrales.toleranciaRelacionTierraFasePorcentaje,
                  'toleranciaRelacionTierraFasePorcentaje',
                )}
            >
              <small>Tol. R<sub>PE</sub> / R<sub>F</sub></small>
              <span
                >±${formatearNumeroAr(ajustes.umbrales.toleranciaRelacionTierraFasePorcentaje, 1)}
                %</span
              >
            </button>
            <button
              type="button"
              class="m3-field-btn"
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
              class="m3-field-btn"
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
        <section class="m3-card" aria-label="Tablas normativas versionadas">
          <h2 class="m3-title-medium">Tablas normativas (AEA 90364)</h2>
          <p class="m3-body">
            Esta aplicación no inventa valores normativos. Cada tabla nace marcada como «A
            verificar» hasta que cargues o confirmes los valores desde tu ejemplar vigente.
          </p>
          ${tablas.tablas.map((t) => this.renderizarTabla(t, vm))}
        </section>

        <!-- EXPERIMENTAL: CONTROL EN ARCO + EVALUACIÓN COMPARATIVA -->
        <section class="m3-card" aria-label="Componente experimental control en arco">
          <h2 class="m3-title-medium">Experimental: control en arco</h2>
          <p class="m3-body">
            Desactivado por defecto. Probá el ensayo comparativo abajo para medir velocidad y error
            real frente al teclado numérico antes de activarlo en obra.
          </p>
          <button
            type="button"
            class=${`m3-btn ${ajustes.controlArcoHabilitado ? 'm3-btn-filled' : 'm3-btn-tonal'}`}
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

          <h3 class="m3-title-small">Prueba comparativa interna (teclado vs arco)</h3>
          <div class="fila">
            <button
              type="button"
              class="m3-btn m3-btn-outlined"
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
              class="m3-btn m3-btn-outlined"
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
                  <p class="m3-num">
                    <strong
                      >Objetivo a ingresar: ${formatearNumeroAr(evalArco.valorObjetivo, 2)}
                      Ω</strong
                    >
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

          <p class="m3-body m3-num">
            Teclado (${evalArco.resumen.ensayosTeclado}):
            ${
              evalArco.resumen.tiempoMedioTecladoMs !== null
                ? `${formatearNumeroAr(evalArco.resumen.tiempoMedioTecladoMs / 1000, 2)} s · error medio ${formatearNumeroAr(evalArco.resumen.errorMedioTeclado ?? 0, 3)} Ω`
                : 'sin ensayos'
            }
          </p>
          <p class="m3-body m3-num">
            Arco (${evalArco.resumen.ensayosArco}):
            ${
              evalArco.resumen.tiempoMedioArcoMs !== null
                ? `${formatearNumeroAr(evalArco.resumen.tiempoMedioArcoMs / 1000, 2)} s · error medio ${formatearNumeroAr(evalArco.resumen.errorMedioArco ?? 0, 3)} Ω`
                : 'sin ensayos'
            }
          </p>
        </section>

        <!-- COPIA DE RESPALDO JSON OFFLINE -->
        <section class="m3-card" aria-label="Copia de respaldo JSON">
          <h2 class="m3-title-medium">Copia de respaldo offline (JSON)</h2>
          <div class="fila">
            <button
              type="button"
              class="m3-btn m3-btn-filled"
              @click=${() => void this.descargarRespaldo()}
            >
              Exportar respaldo JSON
            </button>
            <button
              type="button"
              class="m3-btn m3-btn-tonal"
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
        <section class="m3-card" aria-label="Módulos de la arquitectura">
          <h2 class="m3-title-medium">Módulos de Calculadora eléctrica IEBA</h2>
          ${MODULOS_REGISTRADOS.map(
            (m) => html`
              <div class="fila-tabla">
                <div>
                  <strong>${m.nombre}</strong>
                  <p class="m3-body">${m.descripcion}</p>
                </div>
                <span class=${`m3-badge ${m.estado === 'activo' ? 'ok' : 'tonal'}`}>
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
