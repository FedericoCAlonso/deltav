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
import { SECCIONES_COMERCIALES_IEC_MM2 } from '../../model/modulos/caida-tension/norma-iec60364.js';
import type {
  SensibilidadTtMa,
  TensionLimiteContactoV,
} from '../../model/modulos/lazo-caida/seguridad-lazo-pat.js';
import type { ManoDominante } from '../../model/repositorios/interfaces.js';
import type { AppViewModel } from '../../viewmodel/app-vm.js';
import type { EstadoLazoSimpleVm } from '../../viewmodel/lazo-simple-vm.js';
import {
  iconoAdvertencia,
  iconoCheck,
  iconoEliminar,
  iconoError,
  iconoGuardar,
  iconoInfo,
} from '../components/iconos.js';
import { renderTextoElectrico } from '../components/notacion-electrica.js';
import '../components/tarjeta-zona.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Pantalla 2: Lazo, Continuidad y Seguridad PAT / Z_s.
 * - Submodo «Sin tensión (Ω)»: 1 lectura + largo equivalente + despeje 3 pares + linealidad R(x).
 * - Submodo «PAT / Lazo Z_s»: puesta a tierra en esquema TT (`R_A · I_Δn ≤ U_L`) y contraste
 *   diferencial de impedancia de lazo con tensión (`Z_boca - Z_TS`, IEC 61557-3).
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
        flex-wrap: wrap;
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
        display: flex;
        flex-direction: column;
        gap: 4px;
      }

      .fila-punto {
        display: grid;
        grid-template-columns: 1fr 1fr auto;
        gap: 8px;
        align-items: center;
      }

      .punto-salto {
        padding: 8px 10px;
        border-radius: var(--md-sys-shape-small);
        background: var(--md-sys-color-error-container);
        color: var(--md-sys-color-on-error-container);
        font-size: var(--md-sys-typescale-body-small-size);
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

      .lista-hipotesis {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 10px 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface-container-low);
        border: 1px solid var(--md-sys-color-outline-variant);
        font-size: var(--md-sys-typescale-body-small-size);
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

  /** Guarda la medición actual (continuidad sin tensión, PAT TT o Z_s diferencial) en el informe. */
  private guardarEnInforme(est: EstadoLazoSimpleVm, vm: AppViewModel): void {
    if (est.submodo === 'pat_zs') {
      if (est.tipoVerificacionZs === 'pat_tt') {
        const r = est.resultadoPatTt;
        const eq =
          est.patInstrumento === 'telurimetro_3p' ? 'Telurímetro 3 picas' : 'Lazo Z_s No-Trip';
        void vm.informeVm.agregarEntrada({
          sector: est.sector.trim() || 'Puesta a tierra (TT)',
          tipo: 'pat_lazo_zs',
          valorPrincipal: `${est.patInstrumento === 'lazo_zs_notrip' ? 'Z_s(L–PE)' : 'R_A'} = ${formatearRangoIntervaloAr(r.valorIntervaloOhm, 'Ω', 1)} · U_c = ${formatearRangoIntervaloAr(r.tensionContactoEstimadaV, 'V', 2)}`,
          datosEntrada: `${eq} · ID ${est.patSensibilidadMa} mA · U_L ${est.patTensionLimiteV} V · Límite ${formatearNumeroAr(r.limiteEfectivoOhm, 1)} Ω (${est.patLimiteVerificado ? 'verif.' : 'a verif. AEA'})`,
          zona: r.zona,
          conclusion: r.resumen,
        });
        return;
      }

      const r = est.resultadoLazoDiferencialZs;
      void vm.informeVm.agregarEntrada({
        sector: est.sector.trim() || 'Lazo Z_s diferencial',
        tipo: 'pat_lazo_zs',
        valorPrincipal: `ΔZ tramo ${formatearRangoIntervaloAr(r.deltaZTramoOhm, 'Ω', 2)} (Z_TS ${formatearNumeroAr(est.zsTableroOhm, 2)} Ω → Z_boca ${formatearNumeroAr(est.zsBocaOhm, 2)} Ω)`,
        datosEntrada: `I_k,est boca ≈ ${formatearNumeroAr(r.corrienteFallaPresuntaBocaA, 0)} A · Cable ${formatearNumeroAr(est.seccionActivosMm2, 1)} mm² ${est.material} · ${formatearNumeroAr(est.largoM, 0)} m`,
        zona: r.interpretacion.zona,
        conclusion: r.interpretacion.resumen,
      });
      return;
    }

    const parLabel = etiquetaParConductores(est.parElegido);
    const valorPrincipal = est.resultadoPar
      ? `${parLabel}: ${formatearCentroMasMenosAr(est.resultadoPar.intervaloOhm, 'Ω')} (esp. ${formatearRangoIntervaloAr(est.esperadoParOhm, 'Ω')})`
      : est.linealidad
        ? `Linealidad ${parLabel}: m = ${formatearNumeroAr(est.linealidad.pendienteOhmPorM, 4)} Ω/m · R₀ = ${formatearNumeroAr(est.linealidad.ordenadaOrigenOhm, 3)} Ω · R² = ${formatearNumeroAr(est.linealidad.r2, 3)}`
        : `${parLabel} esperado: ${formatearRangoIntervaloAr(est.esperadoParOhm, 'Ω')}`;
    const datosEntrada = `${est.material} · Activos ${formatearNumeroAr(est.seccionActivosMm2, 1)} mm² · Tierra ${formatearNumeroAr(est.seccionTierraMm2, 1)} mm² · ${formatearNumeroAr(est.largoM, 0)} ± ${formatearNumeroAr(est.margenLargoM, 0)} m · ${formatearNumeroAr(est.temperaturaC, 0)} °C`;
    const conclusion =
      est.interpretacionPar?.resumen ??
      est.linealidad?.resumen ??
      'Cálculo previo a la medición con circuito desenergizado.';

    void vm.informeVm.agregarEntrada({
      sector: est.sector.trim() || parLabel,
      tipo: 'lazo_continuidad',
      valorPrincipal,
      datosEntrada,
      zona: est.interpretacionPar?.zona ?? est.linealidad?.zona ?? null,
      conclusion,
    });
  }

  /** Renderiza la cabecera y resultado del submodo PAT / Lazo Z_s. */
  private renderHeroPatZs(est: EstadoLazoSimpleVm): TemplateResult {
    if (est.tipoVerificacionZs === 'pat_tt') {
      const r = est.resultadoPatTt;
      return html`
        <section class="hero" aria-label="Resultado de puesta a tierra esquema TT">
          <div class="hero-cabecera">
            <span class="m3-title-small">
              ${
                est.patInstrumento === 'telurimetro_3p'
                  ? html`Puesta a tierra R<sub>A</sub> (TT)`
                  : html`Cota Z<sub>s</sub> L–PE (No-Trip)`
              }
            </span>
            <span
              class=${`m3-badge ${r.zona === 'compatible' ? 'ok' : r.zona === 'no_concluyente' ? 'warn' : 'error'}`}
            >
              ${
                r.zona === 'compatible'
                  ? iconoCheck()
                  : r.zona === 'no_concluyente'
                    ? iconoAdvertencia()
                    : iconoError()
              }
              ${r.etiquetaZona}
            </span>
          </div>

          <div class="cifra-principal m3-num">
            ${formatearRangoIntervaloAr(r.valorIntervaloOhm, 'Ω', 1)}
          </div>

          <div class="pildora m3-num">
            <span>
              Límite R<sub>A</sub>: <strong>${formatearNumeroAr(r.limiteEfectivoOhm, 1)} Ω</strong>
            </span>
            <span>
              U<sub>c</sub> (a ${est.patSensibilidadMa} mA):
              <strong>${formatearRangoIntervaloAr(r.tensionContactoEstimadaV, 'V', 2)}</strong>
            </span>
          </div>

          <p class="m3-body">${renderTextoElectrico(r.resumen)}</p>
          ${r.hipotesis.map(
            (h) => html`
              <div class="hipotesis">
                <strong>${renderTextoElectrico(h.titulo)}</strong>
                <p class="m3-body">${renderTextoElectrico(h.explicacion)}</p>
                <p class="siguiente">
                  Siguiente medición: ${renderTextoElectrico(h.siguienteMedicion)}
                </p>
              </div>
            `,
          )}
        </section>
      `;
    }

    const r = est.resultadoLazoDiferencialZs;
    return html`
      <section class="hero" aria-label="Resultado de lazo diferencial Z_s">
        <div class="hero-cabecera">
          <span class="m3-title-small">Lazo diferencial ΔZ<sub>s</sub> (TS → boca)</span>
          <span
            class=${`m3-badge ${r.interpretacion.zona === 'compatible' ? 'ok' : r.interpretacion.zona === 'no_concluyente' ? 'warn' : 'error'}`}
          >
            ${
              r.interpretacion.zona === 'compatible'
                ? iconoCheck()
                : r.interpretacion.zona === 'no_concluyente'
                  ? iconoAdvertencia()
                  : iconoError()
            }
            ${r.interpretacion.etiquetaZona}
          </span>
        </div>

        <div class="cifra-principal m3-num">
          ${formatearRangoIntervaloAr(r.deltaZTramoOhm, 'Ω', 2)}
        </div>

        <div class="pildora m3-num">
          <span>
            Esperado tramo: <strong>${formatearRangoIntervaloAr(est.esperadoParOhm, 'Ω')}</strong>
          </span>
          <span>
            I<sub>k,est</sub> boca:
            <strong>≈ ${formatearNumeroAr(r.corrienteFallaPresuntaBocaA, 0)} A</strong>
          </span>
        </div>

        <ieba-tarjeta-zona .interpretacion=${r.interpretacion}></ieba-tarjeta-zona>
      </section>
    `;
  }

  /** Renderiza la pantalla única de Lazo, Continuidad y Seguridad PAT / Z_s. */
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

    const sensibilidadesTt: readonly SensibilidadTtMa[] = [10, 30, 100, 300, 500];
    const tensionesLimite: readonly TensionLimiteContactoV[] = [24, 50];
    const puentes = vm.equipamientoVm.estado.obtener().puentes;

    return html`
      <div class="contenedor">
        <!-- RESULTADO INMEDIATO ARRIBA -->
        ${
          est.submodo === 'pat_zs'
            ? this.renderHeroPatZs(est)
            : html`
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
                      Esperado:
                      <strong>${formatearRangoIntervaloAr(est.esperadoParOhm, 'Ω')}</strong>
                    </span>
                    ${
                      est.largoEquivalenteM !== null
                        ? html`
                            <span>
                              Equivale a
                              <strong>≈ ${formatearNumeroAr(est.largoEquivalenteM, 0)} m</strong>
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
                              Tierra (${formatearNumeroAr(est.seccionTierraMm2, 1)} mm²) menor que
                              activos (${formatearNumeroAr(est.seccionActivosMm2, 1)} mm²). Verificá
                              criterio en AEA 90364.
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
                            Con el circuito desenergizado y puenteado en el extremo, cargá tu
                            lectura en Ω abajo para saber al instante si responde al tramo.
                          </p>
                        `
                  }
                </section>
              `
        }

        <!-- ENTRADAS RÁPIDAS ABAJO -->
        <section class="m3-card" aria-label="Lectura y datos del tramo">
          <div class="m3-segmented" role="group" aria-label="Tipo de ensayo de lazo">
            <button
              type="button"
              aria-pressed=${est.submodo === 'sin_tension' ? 'true' : 'false'}
              @click=${() => vm.lazoSimpleVm.actualizar({ submodo: 'sin_tension' })}
            >
              ${est.submodo === 'sin_tension' ? iconoCheck() : null} Sin tensión (Ω)
            </button>
            <button
              type="button"
              aria-pressed=${est.submodo === 'pat_zs' ? 'true' : 'false'}
              @click=${() => vm.lazoSimpleVm.actualizar({ submodo: 'pat_zs' })}
            >
              ${est.submodo === 'pat_zs' ? iconoCheck() : null} PAT / Lazo Z<sub>s</sub>
            </button>
          </div>

          <p class="guia-modo">
            ${
              est.submodo === 'sin_tension'
                ? 'Con circuito desenergizado y extremo puenteado, cargá la lectura en Ω para verificar continuidad, empalmes o largo equivalente.'
                : est.tipoVerificacionZs === 'pat_tt'
                  ? html`Verifica la puesta a tierra R<sub>A</sub> en esquema TT (R<sub>A</sub> ·
                      I<sub>Δn</sub> ≤ U<sub>L</sub>) con margen operativo IEC 61557-3.`
                  : html`Resta la impedancia Z<sub>s</sub> del tablero a la medida en boca
                      (ΔZ<sub>s</sub>) para aislar el tramo propio.`
            }
          </p>

          ${
            est.submodo === 'pat_zs'
              ? html`
                  <div class="m3-segmented" role="group" aria-label="Modo de seguridad en servicio">
                    <button
                      type="button"
                      aria-pressed=${est.tipoVerificacionZs === 'pat_tt' ? 'true' : 'false'}
                      @click=${() => vm.lazoSimpleVm.actualizar({ tipoVerificacionZs: 'pat_tt' })}
                    >
                      PAT Esquema TT (R<sub>A</sub>)
                    </button>
                    <button
                      type="button"
                      aria-pressed=${est.tipoVerificacionZs === 'diferencial_zs' ? 'true' : 'false'}
                      @click=${() =>
                        vm.lazoSimpleVm.actualizar({ tipoVerificacionZs: 'diferencial_zs' })}
                    >
                      Z<sub>s</sub> Tablero vs Boca
                    </button>
                  </div>

                  ${
                    est.tipoVerificacionZs === 'pat_tt'
                      ? html`
                          <div class="m3-segmented" role="group" aria-label="Instrumento PAT">
                            <button
                              type="button"
                              aria-pressed=${est.patInstrumento === 'telurimetro_3p' ? 'true' : 'false'}
                              @click=${() =>
                                vm.lazoSimpleVm.actualizar({ patInstrumento: 'telurimetro_3p' })}
                            >
                              Telurímetro 3 picas
                            </button>
                            <button
                              type="button"
                              aria-pressed=${est.patInstrumento === 'lazo_zs_notrip' ? 'true' : 'false'}
                              @click=${() =>
                                vm.lazoSimpleVm.actualizar({ patInstrumento: 'lazo_zs_notrip' })}
                            >
                              Medidor de lazo (No-Trip)
                            </button>
                          </div>

                          <div class="grilla-2">
                            <button
                              type="button"
                              class="m3-field-btn"
                              @click=${() =>
                                this.abrirTeclado(
                                  est.patInstrumento === 'telurimetro_3p'
                                    ? 'Resistencia de la jabalina'
                                    : 'Lazo a tierra (No-Trip)',
                                  'Ω',
                                  est.patValorOhm,
                                  (v) =>
                                    vm.lazoSimpleVm.actualizar({ patValorOhm: Math.max(0, v) }),
                                )}
                            >
                              <small>
                                ${
                                  est.patInstrumento === 'telurimetro_3p'
                                    ? html`R<sub>A</sub> medida`
                                    : html`Z<sub>s</sub> (L–PE)`
                                }
                              </small>
                              <span>${formatearNumeroAr(est.patValorOhm, 1)} Ω</span>
                            </button>

                            <button
                              type="button"
                              class="m3-field-btn"
                              @click=${() =>
                                this.abrirTeclado(
                                  'Límite máximo de tierra (AEA / SRT 900)',
                                  'Ω',
                                  est.patLimiteLocalOhm,
                                  (v) =>
                                    vm.lazoSimpleVm.actualizar({
                                      patLimiteLocalOhm: Math.max(1, v),
                                      patLimiteVerificado: true,
                                    }),
                                )}
                            >
                              <small>
                                Límite máx. (${est.patLimiteVerificado ? 'verif.' : 'a verif. AEA'})
                              </small>
                              <span>${formatearNumeroAr(est.patLimiteLocalOhm, 1)} Ω</span>
                            </button>
                          </div>

                          <div
                            class="chips-fila"
                            role="group"
                            aria-label="Sensibilidad del disyuntor"
                          >
                            ${sensibilidadesTt.map(
                              (s) => html`
                                <button
                                  type="button"
                                  class=${`chip m3-num ${est.patSensibilidadMa === s ? 'activo' : ''}`}
                                  aria-pressed=${est.patSensibilidadMa === s ? 'true' : 'false'}
                                  @click=${() =>
                                    vm.lazoSimpleVm.actualizar({ patSensibilidadMa: s })}
                                >
                                  ${est.patSensibilidadMa === s ? iconoCheck() : null} ${s} mA
                                </button>
                              `,
                            )}
                          </div>

                          <div
                            class="m3-segmented"
                            role="group"
                            aria-label="Tensión límite de contacto"
                          >
                            ${tensionesLimite.map(
                              (u) => html`
                                <button
                                  type="button"
                                  aria-pressed=${est.patTensionLimiteV === u ? 'true' : 'false'}
                                  @click=${() =>
                                    vm.lazoSimpleVm.actualizar({ patTensionLimiteV: u })}
                                >
                                  U<sub>L</sub> = ${u} V (${u === 24 ? 'húmedo/obra' : 'seco'})
                                </button>
                              `,
                            )}
                          </div>
                        `
                      : html`
                          <div class="grilla-2">
                            <button
                              type="button"
                              class="m3-field-btn"
                              @click=${() =>
                                this.abrirTeclado(
                                  'Lazo medido en tablero',
                                  'Ω',
                                  est.zsTableroOhm,
                                  (v) =>
                                    vm.lazoSimpleVm.actualizar({ zsTableroOhm: Math.max(0.01, v) }),
                                )}
                            >
                              <small>Z<sub>s</sub> en tablero (TS)</small>
                              <span>${formatearNumeroAr(est.zsTableroOhm, 2)} Ω</span>
                            </button>

                            <button
                              type="button"
                              class="m3-field-btn"
                              @click=${() =>
                                this.abrirTeclado('Lazo medido en boca', 'Ω', est.zsBocaOhm, (v) =>
                                  vm.lazoSimpleVm.actualizar({ zsBocaOhm: Math.max(0.01, v) }),
                                )}
                            >
                              <small>Z<sub>s</sub> en boca</small>
                              <span>${formatearNumeroAr(est.zsBocaOhm, 2)} Ω</span>
                            </button>
                          </div>

                          <div class="chips-fila" role="group" aria-label="Sección del tramo">
                            ${SECCIONES_COMERCIALES_IEC_MM2.map((s) => {
                              const activo = Math.abs(s - est.seccionActivosMm2) < 1e-6;
                              return html`
                                <button
                                  type="button"
                                  class=${`chip m3-num ${activo ? 'activo' : ''}`}
                                  aria-pressed=${activo ? 'true' : 'false'}
                                  @click=${() =>
                                    vm.lazoSimpleVm.actualizar({ seccionActivosMm2: s })}
                                >
                                  ${activo ? iconoCheck() : null}
                                  ${formatearNumeroAr(s, s % 1 === 0 ? 0 : 1)} mm²
                                </button>
                              `;
                            })}
                          </div>

                          <button
                            type="button"
                            class="m3-field-btn"
                            @click=${() =>
                              this.abrirTeclado('Largo estimado del tramo', 'm', est.largoM, (v) =>
                                vm.lazoSimpleVm.actualizar({ largoM: Math.max(1, v) }),
                              )}
                          >
                            <small>Largo aprox. del tramo (TS → boca)</small>
                            <span>${formatearNumeroAr(est.largoM, 0)} m</span>
                          </button>

                          <label class="fila-toggle">
                            <input
                              type="checkbox"
                              .checked=${est.zsModoNoTrip}
                              @change=${(ev: Event) =>
                                vm.lazoSimpleVm.actualizar({
                                  zsModoNoTrip: (ev.target as HTMLInputElement).checked,
                                })}
                            />
                            <span>Medido con modo No-Trip (~15 mA, mayor incertidumbre)</span>
                          </label>
                        `
                  }

                  <div class="m3-field-group">
                    <label class="m3-field-label" for="sector-lazo-zs"
                      >Tablero / sector (para informe)</label
                    >
                    <input
                      id="sector-lazo-zs"
                      class="m3-input"
                      type="text"
                      .value=${est.sector}
                      @input=${(ev: Event) =>
                        vm.lazoSimpleVm.actualizar({
                          sector: (ev.target as HTMLInputElement).value,
                        })}
                    />
                  </div>
                `
              : html`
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
                    ${SECCIONES_COMERCIALES_IEC_MM2.map((s) => {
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
                          ${activo ? iconoCheck() : null}
                          ${formatearNumeroAr(s, s % 1 === 0 ? 0 : 1)} mm²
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

                  <!-- DESPLEGABLE OPCIONAL 1: SEPARAR FASE, NEUTRO Y TIERRA (3 LECTURAS) -->
                  <details class="bloque-opcional">
                    <summary>¿Dio alto? Separar Fase, Neutro y Tierra (3 lecturas)</summary>
                    <div class="cuerpo-opcional">
                      <p class="m3-body">
                        Cargá los 3 pares en el mismo circuito desenergizado para despejar qué
                        conductor tiene la resistencia extra, verificar simetría F–N y estimar el
                        largo real:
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
                                      <strong
                                        >${formatearCentroMasMenosAr(resC.intervaloOhm, 'Ω')}</strong
                                      >
                                    </div>
                                  `;
                                })}
                              </div>
                              ${
                                est.estimacionLargo
                                  ? html`
                                      <div class="pildora m3-num">
                                        <span>
                                          Largo real (F y N):
                                          <strong
                                            >${formatearRangoIntervaloAr(est.estimacionLargo.largoCombinadoM, 'm', 1)}</strong
                                          >
                                        </span>
                                        <span>
                                          ${
                                            est.estimacionLargo.faseYNeutroConsistentes
                                              ? 'F y N coinciden'
                                              : 'F y N difieren'
                                          }
                                        </span>
                                      </div>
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

                  <!-- DESPLEGABLE OPCIONAL 2: LINEALIDAD MULTIPUNTO R(x) POR BOCAS -->
                  <details class="bloque-opcional">
                    <summary>
                      ¿Dónde está el empalme flojo? Medir varias bocas
                      ${est.puntosLinealidad.length > 0 ? ` (${est.puntosLinealidad.length})` : ''}
                    </summary>
                    <div class="cuerpo-opcional">
                      <p class="m3-body">
                        Cargá 3 o más bocas del mismo circuito (distancia desde tablero + Ω medidos)
                        para separar resistencia fija en tablero (R₀) de un salto por empalme flojo
                        en una caja.
                      </p>

                      ${est.puntosLinealidad.map(
                        (pto) => html`
                          <div class="fila-punto">
                            <button
                              type="button"
                              class="m3-field-btn"
                              @click=${() =>
                                this.abrirTeclado(
                                  `${pto.etiqueta} — Distancia`,
                                  'm',
                                  pto.distanciaM,
                                  (v) =>
                                    vm.lazoSimpleVm.actualizarPuntoLinealidad(pto.id, {
                                      distanciaM: Math.max(0.5, v),
                                    }),
                                )}
                            >
                              <small>${pto.etiqueta} (dist.)</small>
                              <span>${formatearNumeroAr(pto.distanciaM, 1)} m</span>
                            </button>
                            <button
                              type="button"
                              class="m3-field-btn"
                              @click=${() =>
                                this.abrirTeclado(
                                  `${pto.etiqueta} — Lectura`,
                                  'Ω',
                                  pto.lecturaOhm,
                                  (v) =>
                                    vm.lazoSimpleVm.actualizarPuntoLinealidad(pto.id, {
                                      lecturaOhm: Math.max(0, v),
                                    }),
                                )}
                            >
                              <small>Lectura (Ω)</small>
                              <span>${formatearNumeroAr(pto.lecturaOhm, 3)} Ω</span>
                            </button>
                            <button
                              type="button"
                              class="m3-btn m3-btn-text"
                              aria-label=${`Eliminar ${pto.etiqueta}`}
                              @click=${() => vm.lazoSimpleVm.eliminarPuntoLinealidad(pto.id)}
                            >
                              ${iconoEliminar()}
                            </button>
                          </div>
                        `,
                      )}

                      <div class="fila-acciones">
                        <button
                          type="button"
                          class="m3-btn m3-btn-outlined btn-grow"
                          @click=${() => vm.lazoSimpleVm.agregarPuntoLinealidad()}
                        >
                          + Agregar boca
                        </button>
                      </div>

                      ${
                        est.linealidad
                          ? html`
                              <div class="pildora m3-num">
                                <span>
                                  Pendiente:
                                  <strong
                                    >${formatearNumeroAr(est.linealidad.pendienteOhmPorM, 4)}
                                    Ω/m</strong
                                  >
                                </span>
                                <span>
                                  R<sub>0</sub> tablero:
                                  <strong
                                    >${formatearNumeroAr(est.linealidad.ordenadaOrigenOhm, 3)}
                                    Ω</strong
                                  >
                                </span>
                                <span>
                                  R<sup>2</sup>:
                                  <strong>${formatearNumeroAr(est.linealidad.r2, 3)}</strong>
                                </span>
                              </div>

                              ${est.linealidad.puntosEvaluados
                                .filter((pe) => pe.saltoSospechoso)
                                .map(
                                  (pe) => html`
                                    <div class="punto-salto m3-num" role="status">
                                      Salto anómalo en <strong>${pe.etiqueta}</strong>: residuo
                                      ${formatearNumeroAr(pe.residuoOhm, 3)} Ω respecto a la recta.
                                    </div>
                                  `,
                                )}

                              <div class="lista-hipotesis">
                                <div>
                                  <span
                                    class=${`m3-badge ${est.linealidad.zona === 'compatible' ? 'ok' : est.linealidad.zona === 'no_concluyente' ? 'warn' : 'error'}`}
                                  >
                                    ${est.linealidad.etiquetaZona}
                                  </span>
                                </div>
                                <p class="m3-body">
                                  ${renderTextoElectrico(est.linealidad.resumen)}
                                </p>
                                ${est.linealidad.hipotesis.map(
                                  (h) => html`
                                    <div>
                                      <strong>${renderTextoElectrico(h.titulo)}:</strong>
                                      ${renderTextoElectrico(h.explicacion)}
                                      <em
                                        >Próxima medición:
                                        ${renderTextoElectrico(h.siguienteMedicion)}</em
                                      >
                                    </div>
                                  `,
                                )}
                              </div>
                            `
                          : null
                      }
                    </div>
                  </details>

                  <details class="bloque-opcional">
                    <summary>Opciones avanzadas (tierra distinta, temp., aluminio, puente)</summary>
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
                      <div class="m3-segmented" role="group" aria-label="Material conductor">
                        <button
                          type="button"
                          aria-pressed=${est.material === 'cobre' ? 'true' : 'false'}
                          @click=${() => vm.lazoSimpleVm.actualizar({ material: 'cobre' })}
                        >
                          Cobre (Cu)
                        </button>
                        <button
                          type="button"
                          aria-pressed=${est.material === 'aluminio' ? 'true' : 'false'}
                          @click=${() => vm.lazoSimpleVm.actualizar({ material: 'aluminio' })}
                        >
                          Aluminio (Al)
                        </button>
                      </div>
                      <div class="grilla-2">
                        <button
                          type="button"
                          class="m3-field-btn"
                          @click=${() =>
                            this.abrirTeclado(
                              'Sección de Tierra (PE)',
                              'mm²',
                              est.seccionTierraMm2,
                              (v) =>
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
                        <button
                          type="button"
                          class="m3-field-btn"
                          @click=${() =>
                            this.abrirTeclado(
                              'Temperatura del cable',
                              '°C',
                              est.temperaturaC,
                              (v) => vm.lazoSimpleVm.actualizar({ temperaturaC: v }),
                              true,
                            )}
                        >
                          <small>Temp. ensayo</small>
                          <span>${formatearNumeroAr(est.temperaturaC, 0)} °C</span>
                        </button>
                      </div>
                      <div class="m3-field-group">
                        <label class="m3-field-label" for="puente-simple"
                          >Descontar juego de puentes</label
                        >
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
                            vm.lazoSimpleVm.actualizar({
                              sector: (ev.target as HTMLInputElement).value,
                            })}
                        />
                      </div>
                    </div>
                  </details>
                `
          }

          <div class=${`fila-acciones ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
            <button
              type="button"
              class="m3-btn m3-btn-text"
              @click=${() => this.verTransparencia(est.transparencia)}
            >
              ${iconoInfo()} Cuentas
            </button>
            <button
              type="button"
              class="m3-btn m3-btn-outlined"
              @click=${() => void vm.irACaidaDesdeLazo()}
            >
              Ver caída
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

if (!customElements.get('ieba-vista-lazo-simple')) {
  customElements.define('ieba-vista-lazo-simple', IebaVistaLazoSimple);
}
