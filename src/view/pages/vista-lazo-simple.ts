import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import {
  formatearCentroMasMenosAr,
  formatearNumeroAr,
  formatearRangoIntervaloAr,
} from '../../model/core/formato.js';
import {
  etiquetaConductor,
  etiquetaParConductores,
  type EntradaTransparencia,
  type ParConductores,
} from '../../model/core/tipos.js';
import { SECCIONES_NORMALIZADAS_MM2 } from '../../model/modulos/lazo-caida/tablas.js';
import type { ManoDominante } from '../../model/repositorios/interfaces.js';
import type { AppViewModel } from '../../viewmodel/app-vm.js';
import type { EstadoLazoSimpleVm } from '../../viewmodel/lazo-simple-vm.js';
import {
  iconoAdvertencia,
  iconoCheck,
  iconoError,
  iconoGuardar,
  iconoInfo,
} from '../components/iconos.js';
import '../components/tarjeta-zona.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Pantalla 2: Lazo / Continuidad (Ω sin tensión).
 * 1 sola pantalla: elegís par + sección + largo + 1 lectura en Ω y al instante ves si condice
 * y a cuántos metros de cable equivale. Solo si hace falta, desplegás las 3 lecturas para
 * separar Fase, Neutro y Tierra.
 */
export class IebaVistaLazoSimple extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    appVm: { attribute: false },
    mano: { type: String },
    estado: { state: true },
  };

  /** Estilos Material 3 compactos para operación con una mano. */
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

      .hero {
        padding: 18px 16px;
        border-radius: var(--md-sys-shape-large);
        background: var(--md-sys-color-surface-container-lowest);
        box-shadow: var(--md-sys-elevation-1);
        border: 1px solid var(--md-sys-color-outline-variant);
        display: flex;
        flex-direction: column;
        gap: 10px;
      }

      .hero-cabecera {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }

      .cifra-principal {
        font-size: 2rem;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: var(--md-sys-color-primary);
        line-height: 1.15;
      }

      .pildora {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface-container);
        font-size: var(--md-sys-typescale-body-medium-size);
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

      .grilla-2 {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: var(--ieba-touch-gap);
      }

      .grilla-3 {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: var(--ieba-touch-gap);
      }

      .caja-cond {
        padding: 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface-container-lowest);
        border: 1px solid var(--md-sys-color-outline-variant);
      }

      .fila-acciones {
        display: flex;
        gap: var(--ieba-touch-gap);
        align-items: center;
      }

      .fila-acciones.zurda {
        flex-direction: row-reverse;
      }

      .btn-grow {
        flex: 1;
      }

      details.bloque-opcional {
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface);
        border: 1px solid var(--md-sys-color-outline-variant);
        padding: 2px 12px;
      }

      details.bloque-opcional summary {
        display: flex;
        align-items: center;
        min-height: var(--ieba-touch-min);
        font-size: var(--md-sys-typescale-label-large-size);
        font-weight: 600;
        color: var(--md-sys-color-primary);
        cursor: pointer;
        list-style: none;
      }

      .cuerpo-opcional {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 6px 0 12px;
      }
    `,
  ];

  /** Referencia al ViewModel raíz. */
  declare appVm: AppViewModel | null;
  /** Preferencia de mano. */
  declare mano: ManoDominante;
  /** Estado reactivo del ViewModel. */
  declare estado: EstadoLazoSimpleVm | null;

  private cancelarSub: (() => void) | null = null;

  /** Inicializa propiedades por defecto. */
  constructor() {
    super();
    this.appVm = null;
    this.mano = 'derecha';
    this.estado = null;
  }

  /** Suscribe la vista al LazoSimpleViewModel. */
  protected override willUpdate(cambiadas: Map<string, unknown>): void {
    if (cambiadas.has('appVm')) {
      this.cancelarSub?.();
      this.cancelarSub = null;
      if (this.appVm) {
        this.estado = this.appVm.lazoSimpleVm.estado.obtener();
        this.cancelarSub = this.appVm.lazoSimpleVm.estado.suscribir((nuevo) => {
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

  /** Abre el teclado numérico inferior. */
  private abrirTeclado(
    etiqueta: string,
    unidad: string,
    actual: number | null,
    alConfirmar: (valor: number) => void,
  ): void {
    this.dispatchEvent(
      new CustomEvent('abrir-teclado', {
        detail: {
          etiqueta,
          unidad,
          valorInicial: actual !== null ? actual.toString().replace('.', ',') : '',
          alConfirmar,
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Abre la hoja inferior de transparencia. */
  private verTransparencia(entradas: readonly EntradaTransparencia[]): void {
    this.dispatchEvent(
      new CustomEvent('ver-transparencia', {
        detail: { entradas },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Guarda la medición de lazo en el cuaderno de Obra / Informe. */
  private guardarEnInforme(est: EstadoLazoSimpleVm, vm: AppViewModel): void {
    const parLabel = etiquetaParConductores(est.parElegido);
    const valorPrincipal = est.resultadoPar
      ? `${parLabel}: ${formatearCentroMasMenosAr(est.resultadoPar.intervaloOhm, 'Ω')} (esp. ${formatearRangoIntervaloAr(est.esperadoParOhm, 'Ω')})`
      : `${parLabel} esperado: ${formatearRangoIntervaloAr(est.esperadoParOhm, 'Ω')}`;
    const datosEntrada = `Activos ${formatearNumeroAr(est.seccionActivosMm2, 1)} mm² · Tierra ${formatearNumeroAr(est.seccionTierraMm2, 1)} mm² · ${formatearNumeroAr(est.largoM, 0)} ± ${formatearNumeroAr(est.margenLargoM, 0)} m`;
    const conclusion =
      est.interpretacionPar?.resumen ?? 'Cálculo previo a la medición con circuito desenergizado.';

    void vm.informeVm.agregarEntrada({
      sector: est.sector.trim() || parLabel,
      tipo: 'lazo_continuidad',
      valorPrincipal,
      datosEntrada,
      zona: est.interpretacionPar?.zona ?? null,
      conclusion,
    });
  }

  /** Renderiza la pantalla única de Continuidad / Lazo Ω. */
  override render(): TemplateResult {
    const est = this.estado;
    const vm = this.appVm;
    if (!est || !vm) return html`<div class="contenedor"></div>`;

    const paresRapidos: readonly ParConductores[] =
      est.sistema === 'monofasico'
        ? [
            { a: 'L', b: 'N' },
            { a: 'L', b: 'PE' },
            { a: 'N', b: 'PE' },
          ]
        : [
            { a: 'L1', b: 'N' },
            { a: 'L1', b: 'L2' },
            { a: 'L1', b: 'PE' },
            { a: 'N', b: 'PE' },
          ];

    const puentes = vm.equipamientoVm.estado.obtener().puentes;

    return html`
      <div class="contenedor">
        <!-- RESULTADO INMEDIATO ARRIBA -->
        <section class="hero" aria-label="Resultado de lazo y continuidad">
          <div class="hero-cabecera">
            <span class="m3-title-small">
              ${etiquetaParConductores(est.parElegido)} (sin tensión)
            </span>
            ${
              est.interpretacionPar
                ? html`
                    <span
                      class=${`m3-badge ${est.interpretacionPar.zona === 'compatible' ? 'ok' : est.interpretacionPar.zona === 'no_concluyente' ? 'warn' : 'error'}`}
                    >
                      ${
                        est.interpretacionPar.zona === 'compatible'
                          ? iconoCheck()
                          : est.interpretacionPar.zona === 'no_concluyente'
                            ? iconoAdvertencia()
                            : iconoError()
                      }
                      ${est.interpretacionPar.etiquetaZona}
                    </span>
                  `
                : html`<span class="m3-badge tonal">Esperado</span>`
            }
          </div>

          <div class="cifra-principal m3-num">
            ${
              est.resultadoPar
                ? formatearCentroMasMenosAr(est.resultadoPar.intervaloOhm, 'Ω')
                : formatearRangoIntervaloAr(est.esperadoParOhm, 'Ω')
            }
          </div>

          <div class="pildora m3-num">
            <span>
              Esperado: <strong>${formatearRangoIntervaloAr(est.esperadoParOhm, 'Ω')}</strong>
            </span>
            ${
              est.largoEquivalenteM !== null
                ? html`
                    <span>
                      Equivale a <strong>≈ ${formatearNumeroAr(est.largoEquivalenteM, 0)} m</strong>
                    </span>
                  `
                : null
            }
          </div>

          ${
            est.tierraMenorQueActivos
              ? html`
                  <div class="m3-banner warn">
                    ${iconoAdvertencia()}
                    <span>
                      Tierra (${formatearNumeroAr(est.seccionTierraMm2, 1)} mm²) menor que activos
                      (${formatearNumeroAr(est.seccionActivosMm2, 1)} mm²). Verificá criterio en AEA
                      90364.
                    </span>
                  </div>
                `
              : null
          }
          ${
            est.interpretacionPar
              ? html`<ieba-tarjeta-zona
                  .interpretacion=${est.interpretacionPar}
                ></ieba-tarjeta-zona>`
              : html`
                  <p class="m3-body">
                    Con el circuito desenergizado y puenteado en el extremo, cargá tu lectura en Ω
                    abajo para saber al instante si responde al tramo.
                  </p>
                `
          }
        </section>

        <!-- ENTRADAS RÁPIDAS ABAJO -->
        <section class="m3-card" aria-label="Lectura y datos del tramo">
          <div class="chips-fila" role="group" aria-label="Par de conductores medido">
            ${paresRapidos.map((par) => {
              const activo = par.a === est.parElegido.a && par.b === est.parElegido.b;
              return html`
                <button
                  type="button"
                  class=${`chip ${activo ? 'activo' : ''}`}
                  aria-pressed=${activo ? 'true' : 'false'}
                  @click=${() => vm.lazoSimpleVm.actualizar({ parElegido: par })}
                >
                  ${activo ? iconoCheck() : null} ${etiquetaParConductores(par)}
                </button>
              `;
            })}
          </div>

          <div class="chips-fila" role="group" aria-label="Sección de activos">
            ${SECCIONES_NORMALIZADAS_MM2.slice(0, 6).map((s) => {
              const activo = Math.abs(s - est.seccionActivosMm2) < 1e-6;
              return html`
                <button
                  type="button"
                  class=${`chip m3-num ${activo ? 'activo' : ''}`}
                  aria-pressed=${activo ? 'true' : 'false'}
                  @click=${() => {
                    const tierraIgual =
                      Math.abs(est.seccionTierraMm2 - est.seccionActivosMm2) < 1e-6;
                    vm.lazoSimpleVm.actualizar({
                      seccionActivosMm2: s,
                      ...(tierraIgual ? { seccionTierraMm2: s } : {}),
                    });
                  }}
                >
                  ${activo ? iconoCheck() : null} ${formatearNumeroAr(s, s % 1 === 0 ? 0 : 1)} mm²
                </button>
              `;
            })}
          </div>

          <div class="grilla-2">
            <button
              type="button"
              class="m3-field-btn"
              @click=${() =>
                this.abrirTeclado('Largo aproximado', 'm', est.largoM, (v) =>
                  vm.lazoSimpleVm.actualizar({ largoM: Math.max(1, v) }),
                )}
            >
              <small>Largo aprox.</small>
              <span>${formatearNumeroAr(est.largoM, 0)} m</span>
            </button>

            <button
              type="button"
              class="m3-field-btn"
              @click=${() =>
                this.abrirTeclado(
                  `Lectura ${etiquetaParConductores(est.parElegido)}`,
                  'Ω',
                  est.lecturaUnicaOhm,
                  (v) => vm.lazoSimpleVm.actualizar({ lecturaUnicaOhm: v }),
                )}
            >
              <small>Lectura medida (Ω)</small>
              <span>
                ${
                  est.lecturaUnicaOhm !== null
                    ? `${formatearNumeroAr(est.lecturaUnicaOhm, 3)} Ω`
                    : 'Tocar para cargar'
                }
              </span>
            </button>
          </div>

          <!-- DESPLEGABLE OPCIONAL: SEPARAR FASE, NEUTRO Y TIERRA SIN ASISTENTE -->
          <details class="bloque-opcional">
            <summary>¿Dio alto? Separar Fase, Neutro y Tierra (3 lecturas)</summary>
            <div class="cuerpo-opcional">
              <p class="m3-body">
                Cargá los 3 pares en el mismo circuito desenergizado para despejar qué conductor
                tiene la resistencia extra:
              </p>
              <div class="grilla-3">
                <button
                  type="button"
                  class="m3-field-btn"
                  @click=${() =>
                    this.abrirTeclado('Lectura Línea–Neutro', 'Ω', est.lecturaLN, (v) =>
                      vm.lazoSimpleVm.actualizar({ lecturaLN: v }),
                    )}
                >
                  <small>L–N</small>
                  <span
                    >${est.lecturaLN !== null ? `${formatearNumeroAr(est.lecturaLN, 2)} Ω` : '—'}</span
                  >
                </button>
                <button
                  type="button"
                  class="m3-field-btn"
                  @click=${() =>
                    this.abrirTeclado('Lectura Línea–Tierra', 'Ω', est.lecturaLPE, (v) =>
                      vm.lazoSimpleVm.actualizar({ lecturaLPE: v }),
                    )}
                >
                  <small>L–T</small>
                  <span
                    >${est.lecturaLPE !== null ? `${formatearNumeroAr(est.lecturaLPE, 2)} Ω` : '—'}</span
                  >
                </button>
                <button
                  type="button"
                  class="m3-field-btn"
                  @click=${() =>
                    this.abrirTeclado('Lectura Neutro–Tierra', 'Ω', est.lecturaNPE, (v) =>
                      vm.lazoSimpleVm.actualizar({ lecturaNPE: v }),
                    )}
                >
                  <small>N–T</small>
                  <span
                    >${est.lecturaNPE !== null ? `${formatearNumeroAr(est.lecturaNPE, 2)} Ω` : '—'}</span
                  >
                </button>
              </div>

              ${
                est.despeje
                  ? html`
                      <div class="grilla-3">
                        ${est.despeje.conductores.map((c) => {
                          const resC = est.despeje?.porConductor[c];
                          if (!resC) return null;
                          return html`
                            <div class="caja-cond m3-num">
                              <span class="m3-title-small">${etiquetaConductor(c)}</span>
                              <strong>${formatearCentroMasMenosAr(resC.intervaloOhm, 'Ω')}</strong>
                            </div>
                          `;
                        })}
                      </div>
                      ${
                        est.relacionTierraFase
                          ? html`
                              <ieba-tarjeta-zona
                                .interpretacion=${est.relacionTierraFase.interpretacion}
                              ></ieba-tarjeta-zona>
                            `
                          : null
                      }
                    `
                  : null
              }
            </div>
          </details>

          <details class="bloque-opcional">
            <summary>Afinar (sección de Tierra distinta, puente, trifásico)</summary>
            <div class="cuerpo-opcional">
              <div class="m3-segmented" role="group" aria-label="Sistema eléctrico">
                <button
                  type="button"
                  aria-pressed=${est.sistema === 'monofasico' ? 'true' : 'false'}
                  @click=${() => vm.lazoSimpleVm.cambiarSistema('monofasico')}
                >
                  Monofásico
                </button>
                <button
                  type="button"
                  aria-pressed=${est.sistema === 'trifasico' ? 'true' : 'false'}
                  @click=${() => vm.lazoSimpleVm.cambiarSistema('trifasico')}
                >
                  Trifásico
                </button>
              </div>
              <div class="grilla-2">
                <button
                  type="button"
                  class="m3-field-btn"
                  @click=${() =>
                    this.abrirTeclado('Sección de Tierra (PE)', 'mm²', est.seccionTierraMm2, (v) =>
                      vm.lazoSimpleVm.actualizar({ seccionTierraMm2: Math.max(0.5, v) }),
                    )}
                >
                  <small>Sección Tierra (PE)</small>
                  <span>${formatearNumeroAr(est.seccionTierraMm2, 1)} mm²</span>
                </button>
                <button
                  type="button"
                  class="m3-field-btn"
                  @click=${() =>
                    this.abrirTeclado('Margen largo (±)', 'm', est.margenLargoM, (v) =>
                      vm.lazoSimpleVm.actualizar({ margenLargoM: Math.max(0, v) }),
                    )}
                >
                  <small>Margen largo</small>
                  <span>±${formatearNumeroAr(est.margenLargoM, 0)} m</span>
                </button>
              </div>
              <div class="m3-field-group">
                <label class="m3-field-label" for="puente-simple">Descontar juego de puentes</label>
                <select
                  id="puente-simple"
                  class="m3-select"
                  .value=${est.puenteId ?? ''}
                  @change=${(ev: Event) => {
                    const val = (ev.target as HTMLSelectElement).value;
                    vm.lazoSimpleVm.actualizar({ puenteId: val === '' ? null : val });
                  }}
                >
                  <option value="">Sin descuento (0 Ω)</option>
                  ${puentes.map(
                    (p) => html`
                      <option value=${p.id} ?selected=${est.puenteId === p.id}>
                        ${p.nombre} (${formatearNumeroAr(p.resistenciaActualOhm, 3)} Ω)
                      </option>
                    `,
                  )}
                </select>
              </div>
              <div class="m3-field-group">
                <label class="m3-field-label" for="sector-lazo">Nombre del circuito</label>
                <input
                  id="sector-lazo"
                  class="m3-input"
                  type="text"
                  .value=${est.sector}
                  @input=${(ev: Event) =>
                    vm.lazoSimpleVm.actualizar({ sector: (ev.target as HTMLInputElement).value })}
                />
              </div>
            </div>
          </details>

          <div class=${`fila-acciones ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
            ${
              est.resultadoPar
                ? html`
                    <button
                      type="button"
                      class="m3-btn m3-btn-text"
                      @click=${() => {
                        if (est.resultadoPar) {
                          this.verTransparencia([est.resultadoPar.transparencia]);
                        }
                      }}
                    >
                      ${iconoInfo()} Cuentas
                    </button>
                  `
                : null
            }
            <button
              type="button"
              class="m3-btn m3-btn-lg m3-btn-tonal btn-grow"
              @click=${() => this.guardarEnInforme(est, vm)}
            >
              ${iconoGuardar()} Guardar en informe
            </button>
          </div>
        </section>
      </div>
    `;
  }
}

if (!customElements.get('ieba-vista-lazo-simple')) {
  customElements.define('ieba-vista-lazo-simple', IebaVistaLazoSimple);
}
