import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { formatearNumeroAr, formatearRangoIntervaloAr } from '../../model/core/formato.js';
import type { EntradaTransparencia } from '../../model/core/tipos.js';
import type {
  LecturaAislacionPar,
  SensibilidadDiferencialMa,
  TensionEnsayoMegohmetroV,
} from '../../model/modulos/fuga-aislacion/calculo-fuga.js';
import type { ManoDominante } from '../../model/repositorios/interfaces.js';
import type { AppViewModel } from '../../viewmodel/app-vm.js';
import type { EstadoFugaVm } from '../../viewmodel/fuga-vm.js';
import {
  iconoAdvertencia,
  iconoCheck,
  iconoError,
  iconoGuardar,
  iconoInfo,
} from '../components/iconos.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Pantalla 3: Fuga y Aislación (Pinza mA en vivo + Megóhmetro MΩ sin tensión).
 * Una sola pantalla directa para diagnosticar disparos de diferencial o pérdidas a tierra.
 */
export class IebaVistaFuga extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    appVm: { attribute: false },
    mano: { type: String },
    estado: { state: true },
  };

  /** Estilos Material 3 limpios y legibles en obra. */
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
        font-size: 1.9rem;
        font-weight: 700;
        color: var(--md-sys-color-primary);
        line-height: 1.15;
      }

      .hipotesis {
        padding: 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface-container-low);
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .siguiente {
        margin: 4px 0 0;
        font-size: var(--md-sys-typescale-body-medium-size);
        font-weight: 600;
        color: var(--md-sys-color-primary);
      }

      .chips-fila {
        display: flex;
        gap: var(--ieba-touch-gap);
        flex-wrap: wrap;
      }

      .chip {
        flex: 1 0 auto;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        min-height: var(--ieba-touch-min);
        padding: 0 12px;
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

      .fila-par-mega {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: var(--ieba-touch-gap);
        align-items: stretch;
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
    `,
  ];

  /** Referencia al ViewModel raíz. */
  declare appVm: AppViewModel | null;
  /** Preferencia de mano. */
  declare mano: ManoDominante;
  /** Estado reactivo de fuga/aislación. */
  declare estado: EstadoFugaVm | null;

  private cancelarSub: (() => void) | null = null;

  /** Inicializa propiedades por defecto. */
  constructor() {
    super();
    this.appVm = null;
    this.mano = 'derecha';
    this.estado = null;
  }

  /** Suscribe la vista al FugaViewModel. */
  protected override willUpdate(cambiadas: Map<string, unknown>): void {
    if (cambiadas.has('appVm')) {
      this.cancelarSub?.();
      this.cancelarSub = null;
      if (this.appVm) {
        this.estado = this.appVm.fugaVm.estado.obtener();
        this.cancelarSub = this.appVm.fugaVm.estado.suscribir((nuevo) => {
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
  private verTransparencia(entrada: EntradaTransparencia): void {
    this.dispatchEvent(
      new CustomEvent('ver-transparencia', {
        detail: { entradas: [entrada] },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Formatea una lectura en MΩ o devuelve guion si falta. */
  private textoLecturaMega(lectura: LecturaAislacionPar | null): string {
    if (!lectura) return 'Tocar para cargar';
    return `${lectura.mayorQueEscala ? '> ' : ''}${formatearNumeroAr(lectura.valorMohm, 2)} MΩ`;
  }

  /** Guarda la verificación actual de pinza o megóhmetro en el informe de obra. */
  private guardarEnInforme(est: EstadoFugaVm, vm: AppViewModel): void {
    if (est.submodo === 'pinza') {
      const r = est.resultadoPinza;
      void vm.informeVm.agregarEntrada({
        sector: est.sector.trim() || 'Circuito fuga',
        tipo: 'fuga_pinza',
        valorPrincipal: `Fuga ${formatearRangoIntervaloAr(r.fugaIntervaloMa, 'mA', 1)} (${formatearNumeroAr(r.porcentajeDeSensibilidad, 0)} % de ${est.sensibilidadMa} mA)`,
        datosEntrada: `Diferencial IΔn = ${est.sensibilidadMa} mA · modo ${est.modoPinza === 'directa' ? 'abrazando L+N' : 'resta I_L - I_N'}`,
        zona: r.zona,
        conclusion: r.resumen,
      });
    } else {
      const r = est.resultadoMegohmetro;
      void vm.informeVm.agregarEntrada({
        sector: est.sector.trim() || 'Circuito aislación',
        tipo: 'megohmetro',
        valorPrincipal: r.peorPar
          ? `Mínimo ${r.peorPar.lectura.mayorQueEscala ? '>' : ''}${formatearNumeroAr(r.peorPar.lectura.valorMohm, 2)} MΩ (${r.peorPar.nombre})`
          : 'Sin lecturas',
        datosEntrada: `Ensayo ${est.tensionEnsayoV} V CC · Ref. ${formatearNumeroAr(est.referenciaMinimaMohm, 2)} MΩ`,
        zona: r.zona,
        conclusion: r.resumen,
      });
    }
  }

  /** Renderiza la pantalla única de Fuga y Aislación. */
  override render(): TemplateResult {
    const est = this.estado;
    const vm = this.appVm;
    if (!est || !vm) return html`<div class="contenedor"></div>`;

    const sensibilidades: readonly SensibilidadDiferencialMa[] = [10, 30, 100, 300];
    const tensionesMega: readonly TensionEnsayoMegohmetroV[] = [250, 500, 1000];

    const resPinza = est.resultadoPinza;
    const resMega = est.resultadoMegohmetro;

    const zonaActual = est.submodo === 'pinza' ? resPinza.zona : resMega.zona;
    const etiquetaZonaActual =
      est.submodo === 'pinza' ? resPinza.etiquetaZona : resMega.etiquetaZona;
    const resumenActual = est.submodo === 'pinza' ? resPinza.resumen : resMega.resumen;
    const hipotesisActuales = est.submodo === 'pinza' ? resPinza.hipotesis : resMega.hipotesis;
    const transparenciaActual =
      est.submodo === 'pinza' ? resPinza.transparencia : resMega.transparencia;

    return html`
      <div class="contenedor">
        <!-- RESULTADO DIRECTO ARRIBA -->
        <section class="hero" aria-label="Diagnóstico de fuga y aislación">
          <div class="hero-cabecera">
            <span class="m3-title-small">
              ${
                est.submodo === 'pinza'
                  ? `Diferencial IΔn = ${est.sensibilidadMa} mA`
                  : `Megóhmetro ${est.tensionEnsayoV} V CC`
              }
            </span>
            ${
              zonaActual
                ? html`
                    <span
                      class=${`m3-badge ${zonaActual === 'compatible' ? 'ok' : zonaActual === 'no_concluyente' ? 'warn' : 'error'}`}
                    >
                      ${
                        zonaActual === 'compatible'
                          ? iconoCheck()
                          : zonaActual === 'no_concluyente'
                            ? iconoAdvertencia()
                            : iconoError()
                      }
                      ${etiquetaZonaActual}
                    </span>
                  `
                : html`<span class="m3-badge tonal">Sin lecturas</span>`
            }
          </div>

          <div class="cifra-principal m3-num">
            ${
              est.submodo === 'pinza'
                ? `${formatearRangoIntervaloAr(resPinza.fugaIntervaloMa, 'mA', 1)}`
                : resMega.peorPar
                  ? `${resMega.peorPar.lectura.mayorQueEscala ? '> ' : ''}${formatearNumeroAr(resMega.peorPar.lectura.valorMohm, 2)} MΩ`
                  : '— MΩ'
            }
          </div>

          <p class="m3-body">${resumenActual}</p>

          ${hipotesisActuales.map(
            (h) => html`
              <div class="hipotesis">
                <strong>${h.titulo}</strong>
                <p class="m3-body">${h.explicacion}</p>
                <p class="siguiente">Siguiente medición: ${h.siguienteMedicion}</p>
              </div>
            `,
          )}
        </section>

        <!-- ENTRADAS EN ZONA DE PULGAR -->
        <section class="m3-card" aria-label="Selector de instrumento y lecturas">
          <div class="m3-segmented" role="group" aria-label="Tipo de ensayo">
            <button
              type="button"
              aria-pressed=${est.submodo === 'pinza' ? 'true' : 'false'}
              @click=${() => vm.fugaVm.actualizar({ submodo: 'pinza' })}
            >
              ${est.submodo === 'pinza' ? iconoCheck() : null} Pinza (mA vivo)
            </button>
            <button
              type="button"
              aria-pressed=${est.submodo === 'megohmetro' ? 'true' : 'false'}
              @click=${() => vm.fugaVm.actualizar({ submodo: 'megohmetro' })}
            >
              ${est.submodo === 'megohmetro' ? iconoCheck() : null} Megóhmetro (MΩ)
            </button>
          </div>

          ${
            est.submodo === 'pinza'
              ? html`
                  <div class="chips-fila" role="group" aria-label="Sensibilidad del diferencial">
                    ${sensibilidades.map(
                      (s) => html`
                        <button
                          type="button"
                          class=${`chip m3-num ${est.sensibilidadMa === s ? 'activo' : ''}`}
                          aria-pressed=${est.sensibilidadMa === s ? 'true' : 'false'}
                          @click=${() => vm.fugaVm.actualizar({ sensibilidadMa: s })}
                        >
                          ${est.sensibilidadMa === s ? iconoCheck() : null} ${s} mA
                        </button>
                      `,
                    )}
                  </div>

                  <div class="m3-segmented" role="group" aria-label="Forma de medir con pinza">
                    <button
                      type="button"
                      aria-pressed=${est.modoPinza === 'directa' ? 'true' : 'false'}
                      @click=${() => vm.fugaVm.actualizar({ modoPinza: 'directa' })}
                    >
                      Abrazando L + N
                    </button>
                    <button
                      type="button"
                      aria-pressed=${est.modoPinza === 'resta' ? 'true' : 'false'}
                      @click=${() => vm.fugaVm.actualizar({ modoPinza: 'resta' })}
                    >
                      Restar I_L y I_N
                    </button>
                  </div>

                  ${
                    est.modoPinza === 'directa'
                      ? html`
                          <button
                            type="button"
                            class="m3-field-btn"
                            @click=${() =>
                              this.abrirTeclado(
                                'Fuga medida (abrazando L+N)',
                                'mA',
                                est.fugaDirectaMa,
                                (v) => vm.fugaVm.actualizar({ fugaDirectaMa: Math.max(0, v) }),
                              )}
                          >
                            <small>Fuga leída en pinza</small>
                            <span>${formatearNumeroAr(est.fugaDirectaMa, 1)} mA</span>
                          </button>
                        `
                      : html`
                          <div class="grilla-2">
                            <button
                              type="button"
                              class="m3-field-btn"
                              @click=${() =>
                                this.abrirTeclado('Corriente Fase', 'A', est.corrienteFaseA, (v) =>
                                  vm.fugaVm.actualizar({ corrienteFaseA: Math.max(0, v) }),
                                )}
                            >
                              <small>I Fase (A)</small>
                              <span>${formatearNumeroAr(est.corrienteFaseA, 2)} A</span>
                            </button>
                            <button
                              type="button"
                              class="m3-field-btn"
                              @click=${() =>
                                this.abrirTeclado(
                                  'Corriente Neutro',
                                  'A',
                                  est.corrienteNeutroA,
                                  (v) => vm.fugaVm.actualizar({ corrienteNeutroA: Math.max(0, v) }),
                                )}
                            >
                              <small>I Neutro (A)</small>
                              <span>${formatearNumeroAr(est.corrienteNeutroA, 2)} A</span>
                            </button>
                          </div>
                        `
                  }
                `
              : html`
                  <div class="m3-banner warn">
                    ${iconoAdvertencia()}
                    <span>
                      Sin tensión y con electrónica/lámparas desconectadas antes de inyectar
                      ${est.tensionEnsayoV} V CC.
                    </span>
                  </div>

                  <div class="chips-fila" role="group" aria-label="Tensión de ensayo">
                    ${tensionesMega.map(
                      (v) => html`
                        <button
                          type="button"
                          class=${`chip m3-num ${est.tensionEnsayoV === v ? 'activo' : ''}`}
                          aria-pressed=${est.tensionEnsayoV === v ? 'true' : 'false'}
                          @click=${() => vm.fugaVm.actualizar({ tensionEnsayoV: v })}
                        >
                          ${est.tensionEnsayoV === v ? iconoCheck() : null} ${v} V
                        </button>
                      `,
                    )}
                  </div>

                  ${(
                    [
                      { clave: 'lineaTierra', label: 'Línea – Tierra (MΩ)', val: est.lineaTierra },
                      {
                        clave: 'neutroTierra',
                        label: 'Neutro – Tierra (MΩ)',
                        val: est.neutroTierra,
                      },
                      { clave: 'lineaNeutro', label: 'Línea – Neutro (MΩ)', val: est.lineaNeutro },
                    ] as const
                  ).map(
                    (item) => html`
                      <div class="fila-par-mega">
                        <button
                          type="button"
                          class="m3-field-btn"
                          @click=${() =>
                            this.abrirTeclado(item.label, 'MΩ', item.val?.valorMohm ?? null, (v) =>
                              vm.fugaVm.establecerLecturaMegohmetro(item.clave, {
                                valorMohm: Math.max(0, v),
                                mayorQueEscala: false,
                              }),
                            )}
                        >
                          <small>${item.label}</small>
                          <span>${this.textoLecturaMega(item.val)}</span>
                        </button>
                        <button
                          type="button"
                          class="m3-btn m3-btn-tonal"
                          @click=${() =>
                            vm.fugaVm.establecerLecturaMegohmetro(item.clave, {
                              valorMohm: 200,
                              mayorQueEscala: true,
                            })}
                        >
                          &gt;200
                        </button>
                      </div>
                    `,
                  )}

                  <button
                    type="button"
                    class="m3-field-btn"
                    @click=${() =>
                      this.abrirTeclado(
                        'Referencia mínima editable (verificar AEA 90364)',
                        'MΩ',
                        est.referenciaMinimaMohm,
                        (v) =>
                          vm.fugaVm.actualizar({
                            referenciaMinimaMohm: Math.max(0.1, v),
                            referenciaVerificadaUsuario: true,
                          }),
                      )}
                  >
                    <small>
                      Referencia mínima
                      (${est.referenciaVerificadaUsuario ? 'confirmada' : 'a verificar AEA'})
                    </small>
                    <span>${formatearNumeroAr(est.referenciaMinimaMohm, 2)} MΩ</span>
                  </button>
                `
          }

          <div class="m3-field-group">
            <label class="m3-field-label" for="sector-fuga"
              >Circuito / artefacto (para informe)</label
            >
            <input
              id="sector-fuga"
              class="m3-input"
              type="text"
              .value=${est.sector}
              @input=${(ev: Event) =>
                vm.fugaVm.actualizar({ sector: (ev.target as HTMLInputElement).value })}
            />
          </div>

          <div class=${`fila-acciones ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
            <button
              type="button"
              class="m3-btn m3-btn-text"
              @click=${() => this.verTransparencia(transparenciaActual)}
            >
              ${iconoInfo()} Cuentas
            </button>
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

if (!customElements.get('ieba-vista-fuga')) {
  customElements.define('ieba-vista-fuga', IebaVistaFuga);
}
