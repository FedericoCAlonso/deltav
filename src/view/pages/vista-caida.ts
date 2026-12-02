import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { formatearNumeroAr, formatearRangoIntervaloAr } from '../../model/core/formato.js';
import { centroIntervalo } from '../../model/core/intervalo.js';
import type { EntradaTransparencia } from '../../model/core/tipos.js';
import type {
  ModoCaidaTension,
  TipoReferenciaAguasArriba,
} from '../../model/modulos/caida-tension/calculo-caida.js';
import { SECCIONES_COMERCIALES_IEC_MM2 } from '../../model/modulos/caida-tension/norma-iec60364.js';
import type { ManoDominante } from '../../model/repositorios/interfaces.js';
import type { AppViewModel } from '../../viewmodel/app-vm.js';
import type { EstadoCaidaVm } from '../../viewmodel/caida-vm.js';
import {
  iconoAdvertencia,
  iconoCheck,
  iconoError,
  iconoGuardar,
  iconoInfo,
} from '../components/iconos.js';
import { renderTextoElectrico } from '../components/notacion-electrica.js';
import '../components/tarjeta-zona.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Pantalla 1: Tensión y Corriente (Caída ΔV — IEC 60364-5-52 / Guía-Anexo-BT 2).
 * Una sola pantalla directa: elegís modo (Calcular / Tablero vs Boca / Misma boca),
 * tocás sección + largo + corriente/potencia (o tensiones medidas con control de deriva
 * y descuento diferencial aguas arriba en TS) y arriba ves la respuesta al instante.
 */
export class IebaVistaCaida extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    appVm: { attribute: false },
    mano: { type: String },
    estado: { state: true },
  };

  /** Estilos Material 3 limpios y sin ruido visual. */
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
        padding: 16px;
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

      .cifra-sec {
        font-size: 1rem;
        font-weight: 600;
        color: var(--md-sys-color-on-surface-variant);
        margin-left: 8px;
      }

      .pildora-comparativa {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        padding: 10px 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface-container);
        font-size: var(--md-sys-typescale-body-medium-size);
      }

      .pildora-norma {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        padding: 10px 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-secondary-container);
        color: var(--md-sys-color-on-secondary-container);
        font-size: var(--md-sys-typescale-body-medium-size);
      }

      .norma-detalle {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      .norma-sub {
        font-size: var(--md-sys-typescale-label-medium-size);
        opacity: 0.9;
      }

      .btn-aplicar {
        min-height: 40px;
        padding: 0 14px;
        border-radius: var(--md-sys-shape-full);
        border: 1px solid var(--md-sys-color-outline);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-primary);
        font-size: var(--md-sys-typescale-label-large-size);
        font-weight: 600;
        cursor: pointer;
        touch-action: manipulation;
      }

      .aviso-compacto {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        padding: 8px 12px;
        border-radius: var(--md-sys-shape-small);
        background: var(--md-sys-color-warning-container);
        color: var(--md-sys-color-on-warning-container);
        font-size: var(--md-sys-typescale-body-small-size);
        line-height: 1.35;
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
        min-width: 56px;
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

      .grilla-campos {
        display: grid;
        grid-template-columns: repeat(2, 1fr);
        gap: var(--ieba-touch-gap);
      }

      @media (min-width: 600px) {
        .grilla-campos {
          grid-template-columns: repeat(4, 1fr);
        }
      }

      .fila-acciones {
        display: flex;
        flex-wrap: wrap;
        gap: var(--ieba-touch-gap);
        align-items: center;
      }

      .fila-acciones.zurda {
        flex-direction: row-reverse;
      }

      .btn-grow {
        flex: 1;
      }

      details.afinar {
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface);
        border: 1px solid var(--md-sys-color-outline-variant);
        padding: 2px 12px;
      }

      details.afinar summary {
        display: flex;
        align-items: center;
        min-height: var(--ieba-touch-min);
        font-size: var(--md-sys-typescale-label-large-size);
        font-weight: 600;
        color: var(--md-sys-color-primary);
        cursor: pointer;
        list-style: none;
      }

      .afinar-cuerpo {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 4px 0 12px;
      }

      .fila-toggle {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: var(--ieba-touch-min);
        padding: 6px 8px;
        border-radius: var(--md-sys-shape-small);
        background: var(--md-sys-color-surface-container-low);
        font-size: var(--md-sys-typescale-body-medium-size);
        cursor: pointer;
      }

      .fila-toggle input {
        width: 20px;
        height: 20px;
        accent-color: var(--md-sys-color-primary);
        flex-shrink: 0;
      }

      .fila-limpiar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }
    `,
  ];

  /** Referencia al ViewModel raíz. */
  declare appVm: AppViewModel | null;
  /** Preferencia de mano para espejar acciones. */
  declare mano: ManoDominante;
  /** Instantánea reactiva del ViewModel de caída. */
  declare estado: EstadoCaidaVm | null;

  private cancelarSub: (() => void) | null = null;

  /** Inicializa valores por defecto. */
  constructor() {
    super();
    this.appVm = null;
    this.mano = 'derecha';
    this.estado = null;
  }

  /** Suscribe la vista al CaidaViewModel. */
  protected override willUpdate(cambiadas: Map<string, unknown>): void {
    if (cambiadas.has('appVm')) {
      this.cancelarSub?.();
      this.cancelarSub = null;
      if (this.appVm) {
        this.estado = this.appVm.caidaVm.estado.obtener();
        this.cancelarSub = this.appVm.caidaVm.estado.suscribir((nuevo) => {
          this.estado = nuevo;
        });
      }
    }
  }

  /** Cancela suscripción al desmontar. */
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
    permitirNegativo = false,
  ): void {
    this.dispatchEvent(
      new CustomEvent('abrir-teclado', {
        detail: {
          etiqueta,
          unidad,
          valorInicial: actual !== null ? actual.toString().replace('.', ',') : '',
          permitirNegativo,
          alConfirmar,
        },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Abre la hoja inferior de transparencia con fórmulas y supuestos. */
  private verTransparencia(entradas: readonly EntradaTransparencia[]): void {
    this.dispatchEvent(
      new CustomEvent('ver-transparencia', {
        detail: { entradas },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Guarda el cálculo o contraste actual en el cuaderno de Obra / Informe. */
  private guardarEnInforme(est: EstadoCaidaVm, vm: AppViewModel): void {
    const res = est.resultado;
    const dim = res.dimensionamiento;
    const metro = res.metrologiaContraste;
    const etiquetaSistema =
      est.sistema === 'trifasico'
        ? `${formatearNumeroAr(est.tensionNominalV, 0)} V Tri`
        : est.sistema === 'continua'
          ? `${formatearNumeroAr(est.tensionNominalV, 0)} V CC`
          : `${formatearNumeroAr(est.tensionNominalV, 0)} V Mono`;
    const etiquetaAisl = est.aislamiento === 'pvc_70' ? 'PVC 70 °C' : 'XLPE 90 °C';
    const seccionTexto = `${est.conductoresPorFase} × ${formatearNumeroAr(est.seccionMm2, est.seccionMm2 % 1 === 0 ? 0 : 1)} mm²`;
    const recomendadaTexto = `${dim.conductoresPorFase} × ${formatearNumeroAr(dim.seccionNormalizadaMm2, dim.seccionNormalizadaMm2 % 1 === 0 ? 0 : 1)} mm²`;

    const prefijoContraste =
      metro && metro.caidaAguasArribaDescontadaV > 0 && res.caidaMedidaV
        ? `ΔV tramo ${formatearNumeroAr(centroIntervalo(res.caidaMedidaV), 1)} V (TS ${formatearNumeroAr(metro.caidaAguasArribaDescontadaV, 1)} V desc.)`
        : res.caidaMedidaV && res.caidaMedidaPorcentaje !== null
          ? `ΔV medido ${formatearNumeroAr(centroIntervalo(res.caidaMedidaV), 1)} V (${formatearNumeroAr(res.caidaMedidaPorcentaje, 1)} %)`
          : '';

    const valorPrincipal =
      res.caidaMedidaV && res.caidaMedidaPorcentaje !== null
        ? `${prefijoContraste} vs esp. ${formatearRangoIntervaloAr(res.caidaEsperadaV, 'V')}`
        : `ΔU ${formatearNumeroAr(centroIntervalo(res.caidaEsperadaV), 2)} V (${formatearNumeroAr(centroIntervalo(res.caidaEsperadaPorcentaje), 2)} %) · mín. IEC ${recomendadaTexto}`;

    const notaDeriva =
      metro?.derivaRedV !== null && metro?.derivaRedV !== undefined
        ? ` · deriva red ${formatearNumeroAr(metro.derivaRedV, 1)} V`
        : '';
    const datosEntrada = `${etiquetaSistema} · ${seccionTexto} ${est.material} (${etiquetaAisl}) · ${formatearNumeroAr(est.largoM, 0)} ± ${formatearNumeroAr(est.margenLargoM, 0)} m · ${formatearNumeroAr(res.corrienteEfectivaA, 1)} A · cos φ ${formatearNumeroAr(dim.cosPhiEfectivo, 2)}${notaDeriva}`;
    const conclusion =
      res.interpretacion?.resumen ??
      `Sección mín. por caída (≤ ${formatearNumeroAr(est.caidaAdmisiblePorcentaje, 1)} %): ${recomendadaTexto} (ΔU real ${formatearNumeroAr(dim.verificacionFinal.caidaTotalV, 2)} V / ${formatearNumeroAr(dim.verificacionFinal.caidaPorcentaje, 2)} %). Verificar I_máx, cortocircuito y límites AEA 90364.`;

    void vm.informeVm.agregarEntrada({
      sector: est.sector.trim() || 'Circuito sin nombre',
      tipo: 'caida_tension',
      valorPrincipal,
      datosEntrada,
      zona: res.interpretacion?.zona ?? null,
      conclusion,
      ...(metro && metro.avisosMetrologicos.length > 0
        ? { advertenciasCampo: metro.avisosMetrologicos }
        : {}),
    });
  }

  /** Renderiza la pantalla única de Tensión y Corriente. */
  override render(): TemplateResult {
    const est = this.estado;
    const vm = this.appVm;
    if (!est || !vm) return html`<div class="contenedor"></div>`;

    const res = est.resultado;
    const dim = res.dimensionamiento;
    const metro = res.metrologiaContraste;
    const modos: readonly { readonly id: ModoCaidaTension; readonly label: string }[] = [
      { id: 'calcular', label: 'Calcular cable' },
      { id: 'tablero_boca', label: 'Tablero vs Boca' },
      { id: 'misma_boca', label: 'Misma boca' },
    ];
    const guiaModo =
      est.modo === 'calcular'
        ? 'Elegí el calibre, los metros y la corriente: arriba ves cuántos voltios se pierden y el cable mínimo sugerido.'
        : est.modo === 'tablero_boca'
          ? 'Con la carga prendida, medí la tensión en el tablero y en la boca para ver si coincide con el cable o hay empalme flojo.'
          : 'En un solo toma: medí sin carga, enchufá una carga conocida y medí de nuevo (abajo podés descontar lo que cae en el tablero).';
    const tiposAguasArriba: readonly {
      readonly id: TipoReferenciaAguasArriba;
      readonly label: string;
    }[] = [
      { id: 'ninguno', label: 'Sin desc.' },
      { id: 'delta_v_ts', label: 'ΔV en TS' },
      { id: 'impedancia_ts', label: 'Z_L-N TS' },
    ];

    const esContraste = est.modo !== 'calcular';
    const centroEspV = centroIntervalo(res.caidaEsperadaV);
    const centroEspPct = centroIntervalo(res.caidaEsperadaPorcentaje);
    const centroMedV = res.caidaMedidaV ? centroIntervalo(res.caidaMedidaV) : null;

    const seccionRecMm2 = dim.afinacionTermica?.permiteReducirSeccion
      ? dim.afinacionTermica.seccionNormalizadaMm2
      : dim.seccionNormalizadaMm2;
    const difiereDeRecomendada =
      Math.abs(est.seccionMm2 - seccionRecMm2) > 1e-6 ||
      est.conductoresPorFase !== dim.conductoresPorFase;

    const alertaImportante = !esContraste
      ? (dim.advertencias.find(
          (a) =>
            a.includes('Conductores separados') ||
            a.includes('supera la intensidad máxima') ||
            a.includes('incrementa el número') ||
            a.includes('obligatoriamente el modelo completo'),
        ) ?? null)
      : (metro?.avisosMetrologicos[0] ?? null);

    return html`
      <div class="contenedor">
        <!-- RESULTADO INSTANTÁNEO ARRIBA -->
        <section class="hero" aria-label="Resultado de caída de tensión">
          <div class="hero-cabecera">
            <span class="m3-title-small">
              ${
                esContraste
                  ? metro && metro.caidaAguasArribaDescontadaV > 0
                    ? 'Contraste diferencial (TS → boca)'
                    : 'Contraste medido vs esperado'
                  : 'Caída de tensión esperada'
              }
            </span>
            ${
              res.interpretacion
                ? html`
                    <span
                      class=${`m3-badge ${res.interpretacion.zona === 'compatible' ? 'ok' : res.interpretacion.zona === 'no_concluyente' ? 'warn' : 'error'}`}
                    >
                      ${
                        res.interpretacion.zona === 'compatible'
                          ? iconoCheck()
                          : res.interpretacion.zona === 'no_concluyente'
                            ? iconoAdvertencia()
                            : iconoError()
                      }
                      ${res.interpretacion.etiquetaZona}
                    </span>
                  `
                : html`
                    <span
                      class=${`m3-badge m3-num ${res.seccionSeleccionadaCumpleAdmisible ? 'ok' : 'warn'}`}
                    >
                      ${res.seccionSeleccionadaCumpleAdmisible ? iconoCheck() : iconoAdvertencia()}
                      ${
                        res.seccionSeleccionadaCumpleAdmisible
                          ? `≤ ${formatearNumeroAr(est.caidaAdmisiblePorcentaje, 1)} %`
                          : `> ${formatearNumeroAr(est.caidaAdmisiblePorcentaje, 1)} %`
                      }
                    </span>
                  `
            }
          </div>

          ${
            esContraste && centroMedV !== null && res.caidaMedidaPorcentaje !== null
              ? html`
                  <div class="m3-num">
                    <span class="cifra-principal">${formatearNumeroAr(centroMedV, 1)} V</span>
                    <span class="cifra-sec"
                      >(${formatearNumeroAr(res.caidaMedidaPorcentaje, 1)} %)</span
                    >
                  </div>
                  <div class="pildora-comparativa m3-num">
                    <span>
                      Esperado:
                      <strong>${formatearRangoIntervaloAr(res.caidaEsperadaV, 'V')}</strong>
                    </span>
                    ${
                      res.resistenciaAparenteOhm && metro
                        ? html`
                            <span>
                              ${renderTextoElectrico(metro.etiquetaImpedanciaAparente.split(' ')[0] ?? '')}
                              ≈
                              <strong
                                >${formatearRangoIntervaloAr(res.resistenciaAparenteOhm, 'Ω')}</strong
                              >
                            </span>
                          `
                        : null
                    }
                  </div>
                  ${
                    metro && metro.caidaAguasArribaDescontadaV > 0
                      ? html`
                          <div class="pildora-norma m3-num">
                            <span>
                              Aguas arriba (TS):
                              <strong
                                >${formatearNumeroAr(metro.caidaAguasArribaDescontadaV, 2)}
                                V</strong
                              >
                            </span>
                            <span>
                              Tramo TS → boca:
                              <strong>${formatearNumeroAr(centroMedV, 2)} V</strong>
                            </span>
                          </div>
                        `
                      : null
                  }
                `
              : html`
                  <div class="m3-num">
                    <span class="cifra-principal">${formatearNumeroAr(centroEspV, 2)} V</span>
                    <span class="cifra-sec">(${formatearNumeroAr(centroEspPct, 2)} %)</span>
                  </div>

                  <div class="pildora-comparativa m3-num">
                    <span>
                      Llegan a la boca:
                      <strong
                        >${formatearRangoIntervaloAr(res.tensionFinalEstimadaV, 'V', 0)}</strong
                      >
                    </span>
                    <span>
                      ${
                        res.caidaReactivaCentralV > 0.005
                          ? html`ΔU<sub>R</sub> ${formatearNumeroAr(res.caidaResistivaCentralV, 2)}
                              V + ΔU<sub>X</sub> ${formatearNumeroAr(res.caidaReactivaCentralV, 2)}
                              V`
                          : html`Rango:
                              <strong
                                >${formatearRangoIntervaloAr(res.caidaEsperadaV, 'V')}</strong
                              >`
                      }
                    </span>
                  </div>

                  <div class="pildora-norma m3-num">
                    <div class="norma-detalle">
                      <span>
                        Cable mínimo sugerido (≤
                        ${formatearNumeroAr(est.caidaAdmisiblePorcentaje, 1)} %):
                        <strong
                          >${dim.conductoresPorFase} ×
                          ${formatearNumeroAr(seccionRecMm2, seccionRecMm2 % 1 === 0 ? 0 : 1)}
                          mm²</strong
                        >
                      </span>
                      <span class="norma-sub">
                        ${est.material === 'cobre' ? 'Cobre' : 'Aluminio'} ·
                        ${est.aislamiento === 'pvc_70' ? 'PVC 70 °C' : 'XLPE 90 °C'}
                        ${
                          dim.afinacionTermica?.permiteReducirSeccion
                            ? ` · Afinado a ${formatearNumeroAr(dim.afinacionTermica.temperaturaRealConductorC, 0)} °C`
                            : ' · Norma IEC 60364-5-52'
                        }
                      </span>
                    </div>
                    ${
                      difiereDeRecomendada
                        ? html`
                            <button
                              type="button"
                              class="btn-aplicar"
                              @click=${() => vm.caidaVm.aplicarSeccionRecomendada()}
                            >
                              Aplicar
                            </button>
                          `
                        : null
                    }
                  </div>
                `
          }
          ${
            alertaImportante
              ? html`
                  <div class="aviso-compacto" role="status">
                    ${iconoAdvertencia()}
                    <span>${renderTextoElectrico(alertaImportante)}</span>
                  </div>
                `
              : null
          }
          ${
            res.interpretacion
              ? html`<ieba-tarjeta-zona .interpretacion=${res.interpretacion}></ieba-tarjeta-zona>`
              : null
          }
        </section>

        <!-- ENTRADAS DIRECTAS EN ZONA DE PULGAR -->
        <section class="m3-card" aria-label="Datos del tramo y medición">
          <div class="m3-segmented" role="group" aria-label="Modo de trabajo">
            ${modos.map(
              (m) => html`
                <button
                  type="button"
                  aria-pressed=${est.modo === m.id ? 'true' : 'false'}
                  @click=${() => vm.caidaVm.actualizar({ modo: m.id })}
                >
                  ${est.modo === m.id ? iconoCheck() : null} ${m.label}
                </button>
              `,
            )}
          </div>

          <p class="guia-modo">${guiaModo}</p>

          <div class="chips-fila" role="group" aria-label="Sección del cable">
            ${SECCIONES_COMERCIALES_IEC_MM2.map((s) => {
              const activo = Math.abs(s - est.seccionMm2) < 1e-6;
              return html`
                <button
                  type="button"
                  class=${`chip m3-num ${activo ? 'activo' : ''}`}
                  aria-pressed=${activo ? 'true' : 'false'}
                  @click=${() => vm.caidaVm.actualizar({ seccionMm2: s })}
                >
                  ${activo ? iconoCheck() : null} ${formatearNumeroAr(s, s % 1 === 0 ? 0 : 1)} mm²
                </button>
              `;
            })}
          </div>

          <div class="grilla-campos">
            <button
              type="button"
              class="m3-field-btn"
              @click=${() =>
                this.abrirTeclado('Largo del cable (ida)', 'm', est.largoM, (v) =>
                  vm.caidaVm.actualizar({ largoM: Math.max(0.5, v) }),
                )}
            >
              <small>Largo del cable</small>
              <span>${formatearNumeroAr(est.largoM, 0)} m</span>
            </button>

            ${
              est.modoCarga === 'potencia'
                ? html`
                    <button
                      type="button"
                      class="m3-field-btn"
                      @click=${() =>
                        this.abrirTeclado('Potencia de la carga', 'W', est.potenciaW, (v) =>
                          vm.caidaVm.actualizar({ potenciaW: Math.max(0, v) }),
                        )}
                    >
                      <small>Potencia</small>
                      <span>${formatearNumeroAr(est.potenciaW, 0)} W</span>
                    </button>
                  `
                : html`
                    <button
                      type="button"
                      class="m3-field-btn"
                      @click=${() =>
                        this.abrirTeclado('Corriente', 'A', est.corrienteA, (v) =>
                          vm.caidaVm.actualizar({ corrienteA: Math.max(0, v) }),
                        )}
                    >
                      <small>${esContraste ? 'Corriente (pinza)' : 'Corriente'}</small>
                      <span>${formatearNumeroAr(est.corrienteA, 1)} A</span>
                    </button>
                  `
            }
            ${
              esContraste
                ? html`
                    <button
                      type="button"
                      class="m3-field-btn"
                      @click=${() =>
                        this.abrirTeclado(
                          est.modo === 'misma_boca' ? 'Tensión sin carga' : 'Tensión en tablero',
                          'V',
                          est.tensionOrigenV,
                          (v) => vm.caidaVm.actualizar({ tensionOrigenV: v }),
                        )}
                    >
                      <small
                        >${est.modo === 'misma_boca' ? 'Sin carga (V)' : 'Tensión tablero'}</small
                      >
                      <span>${formatearNumeroAr(est.tensionOrigenV, 1)} V</span>
                    </button>

                    <button
                      type="button"
                      class="m3-field-btn"
                      @click=${() =>
                        this.abrirTeclado(
                          est.modo === 'misma_boca' ? 'Tensión con carga' : 'Tensión en boca',
                          'V',
                          est.tensionExtremoV,
                          (v) => vm.caidaVm.actualizar({ tensionExtremoV: v }),
                        )}
                    >
                      <small>${est.modo === 'misma_boca' ? 'Con carga (V)' : 'Tensión boca'}</small>
                      <span>${formatearNumeroAr(est.tensionExtremoV, 1)} V</span>
                    </button>
                  `
                : html`
                    <button
                      type="button"
                      class="m3-field-btn"
                      @click=${() =>
                        this.abrirTeclado(
                          'Caída máxima permitida (AEA)',
                          '%',
                          est.caidaAdmisiblePorcentaje,
                          (v) =>
                            vm.caidaVm.actualizar({
                              caidaAdmisiblePorcentaje: Math.min(20, Math.max(0.5, v)),
                            }),
                        )}
                    >
                      <small>Caída máx. (%)</small>
                      <span>${formatearNumeroAr(est.caidaAdmisiblePorcentaje, 1)} %</span>
                    </button>

                    <button
                      type="button"
                      class="m3-field-btn"
                      @click=${() =>
                        vm.caidaVm.actualizar({
                          aislamiento: est.aislamiento === 'pvc_70' ? 'xlpe_90' : 'pvc_70',
                        })}
                    >
                      <small>Tipo de cable</small>
                      <span>${est.aislamiento === 'pvc_70' ? 'PVC 70 °C' : 'XLPE 90 °C'}</span>
                    </button>
                  `
            }
          </div>

          ${
            !esContraste && est.presetsCaidaAea.length > 0
              ? html`
                  <div class="chips-fila" role="group" aria-label="Límites AEA cargados por vos">
                    ${est.presetsCaidaAea.map((p) => {
                      const activo = Math.abs(p.porcentaje - est.caidaAdmisiblePorcentaje) < 1e-6;
                      return html`
                        <button
                          type="button"
                          class=${`chip m3-num ${activo ? 'activo' : ''}`}
                          aria-pressed=${activo ? 'true' : 'false'}
                          @click=${() =>
                            vm.caidaVm.actualizar({ caidaAdmisiblePorcentaje: p.porcentaje })}
                        >
                          ${activo ? iconoCheck() : null} ${p.etiqueta}:
                          ${formatearNumeroAr(p.porcentaje, 1)} %
                          ${p.estadoTabla === 'verificado_usuario' ? '' : '(a verif.)'}
                        </button>
                      `;
                    })}
                  </div>
                `
              : null
          }
          ${
            esContraste
              ? html`
                  <details class="afinar">
                    <summary>
                      ${
                        est.modo === 'misma_boca'
                          ? 'Descontar caída del tablero y controlar si varió la red'
                          : 'Controlar si varió la tensión de la red'
                      }
                    </summary>
                    <div class="afinar-cuerpo">
                      ${
                        est.modo === 'misma_boca'
                          ? html`
                              <div
                                class="m3-segmented"
                                role="group"
                                aria-label="Descuento aguas arriba en tablero seccional"
                              >
                                ${tiposAguasArriba.map(
                                  (t) => html`
                                    <button
                                      type="button"
                                      aria-pressed=${est.tipoAguasArriba === t.id ? 'true' : 'false'}
                                      @click=${() =>
                                        vm.caidaVm.actualizar({
                                          tipoAguasArriba: t.id,
                                          ...(t.id === 'ninguno' ? { valorAguasArriba: null } : {}),
                                        })}
                                    >
                                      ${renderTextoElectrico(t.label)}
                                    </button>
                                  `,
                                )}
                              </div>
                              ${
                                est.tipoAguasArriba !== 'ninguno'
                                  ? html`
                                      <button
                                        type="button"
                                        class="m3-field-btn"
                                        @click=${() =>
                                          this.abrirTeclado(
                                            est.tipoAguasArriba === 'delta_v_ts'
                                              ? 'Caída ΔV medida en el TS'
                                              : 'Impedancia Z_L-N medida en el TS',
                                            est.tipoAguasArriba === 'delta_v_ts' ? 'V' : 'Ω',
                                            est.valorAguasArriba,
                                            (v) =>
                                              vm.caidaVm.actualizar({
                                                valorAguasArriba: Math.max(0, v),
                                              }),
                                          )}
                                      >
                                        <small>
                                          ${
                                            est.tipoAguasArriba === 'delta_v_ts'
                                              ? html`ΔV medida en TS (misma carga)`
                                              : html`Z<sub>L–N</sub> en TS (medidor de lazo)`
                                          }
                                        </small>
                                        <span>
                                          ${
                                            est.valorAguasArriba !== null
                                              ? `${formatearNumeroAr(est.valorAguasArriba, est.tipoAguasArriba === 'delta_v_ts' ? 1 : 2)} ${est.tipoAguasArriba === 'delta_v_ts' ? 'V' : 'Ω'}`
                                              : 'Tocar para cargar'
                                          }
                                        </span>
                                      </button>
                                    `
                                  : null
                              }
                            `
                          : null
                      }

                      <div class="fila-limpiar">
                        <button
                          type="button"
                          class="m3-field-btn btn-grow"
                          @click=${() =>
                            this.abrirTeclado(
                              est.modo === 'misma_boca'
                                ? 'V sin carga al terminar (control deriva)'
                                : 'V tablero al volver (control deriva)',
                              'V',
                              est.tensionOrigenDespuesV,
                              (v) => vm.caidaVm.actualizar({ tensionOrigenDespuesV: v }),
                            )}
                        >
                          <small>
                            ${
                              est.modo === 'misma_boca'
                                ? 'V sin carga después (control deriva)'
                                : 'V tablero al volver (control deriva)'
                            }
                          </small>
                          <span>
                            ${
                              est.tensionOrigenDespuesV !== null
                                ? `${formatearNumeroAr(est.tensionOrigenDespuesV, 1)} V`
                                : 'Opcional (recom. ±0,2 V)'
                            }
                          </span>
                        </button>
                        ${
                          est.tensionOrigenDespuesV !== null
                            ? html`
                                <button
                                  type="button"
                                  class="m3-btn m3-btn-text"
                                  @click=${() =>
                                    vm.caidaVm.actualizar({ tensionOrigenDespuesV: null })}
                                >
                                  Quitar
                                </button>
                              `
                            : null
                        }
                      </div>
                    </div>
                  </details>
                `
              : null
          }

          <details class="afinar">
            <summary>Opciones avanzadas (trifásico, CC, potencia W, aluminio, paralelo)</summary>
            <div class="afinar-cuerpo">
              <div class="m3-segmented" role="group" aria-label="Sistema eléctrico">
                <button
                  type="button"
                  aria-pressed=${est.sistema === 'monofasico' ? 'true' : 'false'}
                  @click=${() => vm.caidaVm.cambiarSistema('monofasico')}
                >
                  220 V Mono
                </button>
                <button
                  type="button"
                  aria-pressed=${est.sistema === 'trifasico' ? 'true' : 'false'}
                  @click=${() => vm.caidaVm.cambiarSistema('trifasico')}
                >
                  380 V Tri
                </button>
                <button
                  type="button"
                  aria-pressed=${est.sistema === 'continua' ? 'true' : 'false'}
                  @click=${() => vm.caidaVm.cambiarSistema('continua')}
                >
                  CC
                </button>
              </div>

              <div class="m3-segmented" role="group" aria-label="Material conductor">
                <button
                  type="button"
                  aria-pressed=${est.material === 'cobre' ? 'true' : 'false'}
                  @click=${() => vm.caidaVm.actualizar({ material: 'cobre' })}
                >
                  Cobre (Cu)
                </button>
                <button
                  type="button"
                  aria-pressed=${est.material === 'aluminio' ? 'true' : 'false'}
                  @click=${() => vm.caidaVm.actualizar({ material: 'aluminio' })}
                >
                  Aluminio (Al)
                </button>
              </div>

              <div class="m3-segmented" role="group" aria-label="Ingreso de carga">
                <button
                  type="button"
                  aria-pressed=${est.modoCarga === 'corriente' ? 'true' : 'false'}
                  @click=${() => vm.caidaVm.actualizar({ modoCarga: 'corriente' })}
                >
                  Por Corriente (A)
                </button>
                <button
                  type="button"
                  aria-pressed=${est.modoCarga === 'potencia' ? 'true' : 'false'}
                  @click=${() => vm.caidaVm.actualizar({ modoCarga: 'potencia' })}
                >
                  Por Potencia (W)
                </button>
              </div>

              <div class="grilla-campos">
                <button
                  type="button"
                  class="m3-field-btn"
                  @click=${() =>
                    this.abrirTeclado('Tensión nominal U', 'V', est.tensionNominalV, (v) =>
                      vm.caidaVm.actualizar({ tensionNominalV: Math.max(1, v) }),
                    )}
                >
                  <small>Tensión U</small>
                  <span>${formatearNumeroAr(est.tensionNominalV, 0)} V</span>
                </button>

                <button
                  type="button"
                  class="m3-field-btn"
                  ?disabled=${est.sistema === 'continua'}
                  @click=${() =>
                    this.abrirTeclado('Factor de potencia cos φ', '', est.cosPhi, (v) =>
                      vm.caidaVm.actualizar({ cosPhi: Math.min(1, Math.max(0.1, v)) }),
                    )}
                >
                  <small>cos φ</small>
                  <span>${formatearNumeroAr(dim.cosPhiEfectivo, 2)}</span>
                </button>

                <button
                  type="button"
                  class="m3-field-btn"
                  @click=${() =>
                    this.abrirTeclado(
                      'Conductores por fase (n)',
                      'cond.',
                      est.conductoresPorFase,
                      (v) =>
                        vm.caidaVm.actualizar({
                          conductoresPorFase: Math.min(12, Math.max(1, Math.round(v))),
                        }),
                    )}
                >
                  <small>Paralelo (n)</small>
                  <span>${est.conductoresPorFase} × fase</span>
                </button>

                <button
                  type="button"
                  class="m3-field-btn"
                  ?disabled=${est.sistema === 'continua'}
                  @click=${() =>
                    this.abrirTeclado(
                      'Reactancia inductiva x',
                      'Ω/km',
                      est.reactanciaOhmPorKm,
                      (v) => vm.caidaVm.actualizar({ reactanciaOhmPorKm: Math.max(0, v) }),
                    )}
                >
                  <small>Reactancia x</small>
                  <span>${formatearNumeroAr(est.reactanciaOhmPorKm, 2)} Ω/km</span>
                </button>

                <button
                  type="button"
                  class="m3-field-btn"
                  @click=${() =>
                    this.abrirTeclado('Margen del largo (±)', 'm', est.margenLargoM, (v) =>
                      vm.caidaVm.actualizar({ margenLargoM: Math.max(0, v) }),
                    )}
                >
                  <small>Margen largo</small>
                  <span>±${formatearNumeroAr(est.margenLargoM, 0)} m</span>
                </button>

                <button
                  type="button"
                  class="m3-field-btn"
                  @click=${() =>
                    this.abrirTeclado(
                      'Temp. del cable en ensayo',
                      '°C',
                      est.temperaturaC,
                      (v) => vm.caidaVm.actualizar({ temperaturaC: v }),
                      true,
                    )}
                >
                  <small>Temp. ensayo</small>
                  <span>${formatearNumeroAr(est.temperaturaC, 0)} °C</span>
                </button>
              </div>

              ${
                est.sistema !== 'continua'
                  ? html`
                      <label class="fila-toggle">
                        <input
                          type="checkbox"
                          .checked=${est.conductoresSeparados}
                          @change=${(ev: Event) =>
                            vm.caidaVm.actualizar({
                              conductoresSeparados: (ev.target as HTMLInputElement).checked,
                            })}
                        />
                        <span>Conductores separados físicamente (x = 0,08 deja de ser válido)</span>
                      </label>

                      <label class="fila-toggle">
                        <input
                          type="checkbox"
                          .checked=${est.despreciarReactanciaSiPermitido}
                          @change=${(ev: Event) =>
                            vm.caidaVm.actualizar({
                              despreciarReactanciaSiPermitido: (ev.target as HTMLInputElement)
                                .checked,
                            })}
                        />
                        <span>Despreciar reactancia (x = 0, solo Cu &lt; 35 / Al &lt; 70 mm²)</span>
                      </label>
                    `
                  : null
              }

              <label class="fila-toggle">
                <input
                  type="checkbox"
                  .checked=${est.usarAfinacionTermica}
                  @change=${(ev: Event) =>
                    vm.caidaVm.actualizar({
                      usarAfinacionTermica: (ev.target as HTMLInputElement).checked,
                    })}
                />
                <span
                  >Afinación térmica (θ real con θ<sub>0</sub> e I<sub>máx</sub> corregida)</span
                >
              </label>

              ${
                est.usarAfinacionTermica
                  ? html`
                      <div class="grilla-campos">
                        <button
                          type="button"
                          class="m3-field-btn"
                          @click=${() =>
                            this.abrirTeclado(
                              'Temperatura ambiente θ0',
                              '°C',
                              est.temperaturaAmbienteAfinacionC,
                              (v) => vm.caidaVm.actualizar({ temperaturaAmbienteAfinacionC: v }),
                              true,
                            )}
                        >
                          <small>Ambiente (θ<sub>0</sub>)</small>
                          <span>${formatearNumeroAr(est.temperaturaAmbienteAfinacionC, 0)} °C</span>
                        </button>

                        <button
                          type="button"
                          class="m3-field-btn"
                          @click=${() =>
                            this.abrirTeclado(
                              'Corriente máxima admisible corregida (Imáx)',
                              'A',
                              est.corrienteMaxAdmisibleA,
                              (v) =>
                                vm.caidaVm.actualizar({
                                  corrienteMaxAdmisibleA: Math.max(0.5, v),
                                }),
                            )}
                        >
                          <small>I<sub>máx</sub> corregida</small>
                          <span>${formatearNumeroAr(est.corrienteMaxAdmisibleA, 1)} A</span>
                        </button>
                      </div>
                    `
                  : null
              }

              <div class="m3-field-group">
                <label class="m3-field-label" for="sector-caida"
                  >Nombre del circuito (para informe)</label
                >
                <input
                  id="sector-caida"
                  class="m3-input"
                  type="text"
                  .value=${est.sector}
                  @input=${(ev: Event) =>
                    vm.caidaVm.actualizar({ sector: (ev.target as HTMLInputElement).value })}
                />
              </div>
            </div>
          </details>

          <div class=${`fila-acciones ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
            <button
              type="button"
              class="m3-btn m3-btn-text"
              @click=${() => this.verTransparencia(res.transparencia)}
            >
              ${iconoInfo()} Cuentas
            </button>
            <button
              type="button"
              class="m3-btn m3-btn-outlined"
              @click=${() => void vm.irATableroDesdeCaida()}
            >
              Ver I<sub>z</sub> / ITM
            </button>
            <button
              type="button"
              class="m3-btn m3-btn-lg m3-btn-tonal btn-grow"
              aria-label="Guardar en informe"
              @click=${() => this.guardarEnInforme(est, vm)}
            >
              ${iconoGuardar()} Guardar
            </button>
          </div>
        </section>
      </div>
    `;
  }
}

if (!customElements.get('ieba-vista-caida')) {
  customElements.define('ieba-vista-caida', IebaVistaCaida);
}
