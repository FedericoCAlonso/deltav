import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { formatearNumeroAr, formatearRangoIntervaloAr } from '../../model/core/formato.js';
import type { EntradaTransparencia } from '../../model/core/tipos.js';
import type {
  ClaseDiferencial,
  FondoEscalaMegohmetroMohm,
  FormaOndaEnsayoRcd,
  LecturaAislacionPar,
  ResultadoBotonTest,
  ResultadoMedioIn,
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
import { renderTextoElectrico } from '../components/notacion-electrica.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Pantalla 3: Fuga, Aislación y Diferencial
 * (Pinza mA en vivo + Megóhmetro MΩ sin tensión con fondo configurable + Probador de diferenciales ms/mA).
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

      .lista-verif {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }

      .fila-verif {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 10px;
        border-radius: var(--md-sys-shape-small);
        background: var(--md-sys-color-surface-container-low);
        font-size: var(--md-sys-typescale-body-small-size);
      }

      .verif-datos {
        display: flex;
        flex-direction: column;
        gap: 1px;
        min-width: 0;
      }

      .verif-criterio {
        color: var(--md-sys-color-on-surface-variant);
        font-size: var(--md-sys-typescale-label-medium-size);
      }

      details.bloque-extra {
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface);
        border: 1px solid var(--md-sys-color-outline-variant);
        padding: 2px 12px;
      }

      details.bloque-extra summary {
        display: flex;
        align-items: center;
        min-height: var(--ieba-touch-min);
        font-size: var(--md-sys-typescale-label-large-size);
        font-weight: 600;
        color: var(--md-sys-color-primary);
        cursor: pointer;
        list-style: none;
      }

      .cuerpo-extra {
        display: flex;
        flex-direction: column;
        gap: 10px;
        padding: 4px 0 12px;
      }
    `,
  ];

  /** Referencia al ViewModel raíz. */
  declare appVm: AppViewModel | null;
  /** Preferencia de mano. */
  declare mano: ManoDominante;
  /** Estado reactivo de fuga/aislación/diferencial. */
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

  /** Formatea una lectura en MΩ o devuelve invitación a cargar. */
  private textoLecturaMega(lectura: LecturaAislacionPar | null): string {
    if (!lectura) return 'Tocar para cargar';
    return `${lectura.mayorQueEscala ? '> ' : ''}${formatearNumeroAr(lectura.valorMohm, 2)} MΩ`;
  }

  /** Guarda la verificación actual (pinza, megóhmetro o diferencial) en el informe de obra. */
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
    } else if (est.submodo === 'megohmetro') {
      const r = est.resultadoMegohmetro;
      void vm.informeVm.agregarEntrada({
        sector: est.sector.trim() || 'Circuito aislación',
        tipo: 'megohmetro',
        valorPrincipal: r.peorPar
          ? `Mínimo ${r.peorPar.lectura.mayorQueEscala ? '>' : ''}${formatearNumeroAr(r.peorPar.lectura.valorMohm, 2)} MΩ (${r.peorPar.nombre})`
          : 'Sin lecturas',
        datosEntrada: `Ensayo ${est.tensionEnsayoV} V CC (fondo >${est.fondoEscalaMohm} MΩ) · Ref. ${formatearNumeroAr(est.referenciaMinimaMohm, 2)} MΩ`,
        zona: r.zona,
        conclusion: r.resumen,
      });
    } else {
      const r = est.resultadoDiferencial;
      const partes = r.verificaciones.map((v) => `${v.prueba}: ${v.medido}`);
      void vm.informeVm.agregarEntrada({
        sector: est.sector.trim() || `Diferencial ${est.sensibilidadMa} mA`,
        tipo: 'diferencial_id',
        valorPrincipal:
          partes.length > 0 ? `${r.etiquetaVeredicto} · ${partes.join(' · ')}` : 'Sin lecturas',
        datosEntrada: `ID ${est.sensibilidadMa} mA Clase ${est.claseDiferencial} (${est.tipoTemporalDiferencial === 'selectivo_s' ? 'Selectivo S' : 'General'}, U_L=${est.tensionLimiteContactoV} V) · IEC 61008-1 / 61557-6`,
        zona: r.zona,
        conclusion: r.resumen,
      });
    }
  }

  /** Renderiza la pantalla única de Fuga, Aislación y Probador de Diferenciales. */
  override render(): TemplateResult {
    const est = this.estado;
    const vm = this.appVm;
    if (!est || !vm) return html`<div class="contenedor"></div>`;

    const sensibilidades: readonly SensibilidadDiferencialMa[] = [10, 30, 100, 300, 500];
    const clasesRcd: readonly ClaseDiferencial[] = ['AC', 'A', 'F', 'B'];
    const formasOnda: readonly { readonly id: FormaOndaEnsayoRcd; readonly label: string }[] = [
      { id: 'ca_senoidal', label: 'CA senoidal' },
      { id: 'cc_pulsante', label: 'CC pulsante' },
    ];
    const opcionesTest: readonly { readonly id: ResultadoBotonTest; readonly label: string }[] = [
      { id: 'no_ensayado', label: 'Sin probar' },
      { id: 'abre_ok', label: 'Abre OK' },
      { id: 'no_abre', label: 'No abre' },
    ];
    const tensionesMega: readonly TensionEnsayoMegohmetroV[] = [250, 500, 1000];
    const fondosEscala: readonly FondoEscalaMegohmetroMohm[] = [200, 500, 1000, 2000];
    const opcionesMedioIn: readonly { readonly id: ResultadoMedioIn; readonly label: string }[] = [
      { id: 'no_ensayado', label: 'Sin probar' },
      { id: 'no_disparo', label: 'No disparó' },
      { id: 'disparo', label: 'Disparó' },
    ];

    const resPinza = est.resultadoPinza;
    const resMega = est.resultadoMegohmetro;
    const resDif = est.resultadoDiferencial;

    const zonaActual =
      est.submodo === 'pinza'
        ? resPinza.zona
        : est.submodo === 'megohmetro'
          ? resMega.zona
          : resDif.zona;
    const etiquetaZonaActual =
      est.submodo === 'pinza'
        ? resPinza.etiquetaZona
        : est.submodo === 'megohmetro'
          ? resMega.etiquetaZona
          : resDif.etiquetaVeredicto;
    const resumenActual =
      est.submodo === 'pinza'
        ? resPinza.resumen
        : est.submodo === 'megohmetro'
          ? resMega.resumen
          : resDif.resumen;
    const hipotesisActuales =
      est.submodo === 'pinza'
        ? resPinza.hipotesis
        : est.submodo === 'megohmetro'
          ? resMega.hipotesis
          : resDif.hipotesis;
    const transparenciaActual =
      est.submodo === 'pinza'
        ? resPinza.transparencia
        : est.submodo === 'megohmetro'
          ? resMega.transparencia
          : resDif.transparencia;

    const cifraHero =
      est.submodo === 'pinza'
        ? formatearRangoIntervaloAr(resPinza.fugaIntervaloMa, 'mA', 1)
        : est.submodo === 'megohmetro'
          ? resMega.peorPar
            ? `${resMega.peorPar.lectura.mayorQueEscala ? '> ' : ''}${formatearNumeroAr(resMega.peorPar.lectura.valorMohm, 2)} MΩ`
            : '— MΩ'
          : resDif.veredictoGlobal !== 'pendiente'
            ? resDif.etiquetaVeredicto
            : '— ms';

    return html`
      <div class="contenedor">
        <!-- RESULTADO DIRECTO ARRIBA -->
        <section class="hero" aria-label="Diagnóstico de fuga, aislación y diferencial">
          <div class="hero-cabecera">
            <span class="m3-title-small">
              ${
                est.submodo === 'pinza'
                  ? html`Diferencial I<sub>Δn</sub> = ${est.sensibilidadMa} mA`
                  : est.submodo === 'megohmetro'
                    ? `Aislación (${est.tensionEnsayoV} V CC)`
                    : html`Ensayo diferencial I<sub>Δn</sub> = ${est.sensibilidadMa} mA · Clase
                        ${est.claseDiferencial}
                        (${est.tipoTemporalDiferencial === 'selectivo_s' ? 'Tipo S' : 'General'})`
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

          <div class="cifra-principal m3-num">${cifraHero}</div>

          ${
            est.submodo === 'diferencial'
              ? html`
                  <div class="pildora m3-num">
                    <span>
                      1×:
                      <strong>
                        ${resDif.limiteMin1xMs > 0 ? `${resDif.limiteMin1xMs}–` : '≤ '}${resDif.limiteMax1xMs}
                        ms
                      </strong>
                    </span>
                    <span>
                      5×:
                      <strong>
                        ${resDif.limiteMin5xMs > 0 ? `${resDif.limiteMin5xMs}–` : '≤ '}${resDif.limiteMax5xMs}
                        ms
                      </strong>
                    </span>
                    <span>
                      Rampa:
                      <strong>${formatearRangoIntervaloAr(resDif.ventanaRampaMa, 'mA', 1)}</strong>
                    </span>
                    <span> U<sub>L</sub>: <strong>${est.tensionLimiteContactoV} V</strong> </span>
                  </div>

                  ${
                    resDif.verificaciones.length > 0
                      ? html`
                          <div class="lista-verif" aria-label="Detalle prueba por prueba">
                            ${resDif.verificaciones.map(
                              (v) => html`
                                <div class="fila-verif m3-num">
                                  <div class="verif-datos">
                                    <strong>${renderTextoElectrico(v.prueba)}: ${v.medido}</strong>
                                    <span class="verif-criterio"
                                      >Criterio: ${renderTextoElectrico(v.criterio)}</span
                                    >
                                  </div>
                                  <span
                                    class=${`m3-badge ${v.estado === 'pasa' ? 'ok' : v.estado === 'limite' ? 'warn' : 'error'}`}
                                  >
                                    ${
                                      v.estado === 'pasa'
                                        ? 'PASA'
                                        : v.estado === 'limite'
                                          ? 'LÍMITE'
                                          : 'NO PASA'
                                    }
                                  </span>
                                </div>
                              `,
                            )}
                          </div>
                        `
                      : null
                  }
                `
              : null
          }

          <p class="m3-body">${renderTextoElectrico(resumenActual)}</p>

          ${hipotesisActuales.map(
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

        <!-- ENTRADAS EN ZONA DE PULGAR -->
        <section class="m3-card" aria-label="Selector de instrumento y lecturas">
          <div class="m3-segmented" role="group" aria-label="Tipo de ensayo">
            <button
              type="button"
              aria-pressed=${est.submodo === 'pinza' ? 'true' : 'false'}
              @click=${() => vm.fugaVm.actualizar({ submodo: 'pinza' })}
            >
              ${est.submodo === 'pinza' ? iconoCheck() : null} Pinza (mA)
            </button>
            <button
              type="button"
              aria-pressed=${est.submodo === 'megohmetro' ? 'true' : 'false'}
              @click=${() => vm.fugaVm.actualizar({ submodo: 'megohmetro' })}
            >
              ${est.submodo === 'megohmetro' ? iconoCheck() : null} Megóhmetro
            </button>
            <button
              type="button"
              aria-pressed=${est.submodo === 'diferencial' ? 'true' : 'false'}
              @click=${() => vm.fugaVm.actualizar({ submodo: 'diferencial' })}
            >
              ${est.submodo === 'diferencial' ? iconoCheck() : null} Diferencial (ID)
            </button>
          </div>

          <p class="guia-modo">
            ${
              est.submodo === 'pinza'
                ? 'Con luz prendida, abrazá Fase y Neutro juntos con la pinza de fugas para ver qué tan cerca estás del disparo.'
                : est.submodo === 'megohmetro'
                  ? 'Con luz cortada y artefactos/LEDs desconectados, cargá las lecturas en MΩ para ubicar qué cable tiene pérdida.'
                  : html`Elegí las características del ID (I<sub>Δn</sub>, clase AC/A/F/B, General o
                      Tipo S) y cargá las lecturas del probador para ver prueba por prueba si
                      <strong>PASA</strong> o <strong>NO PASA</strong>.`
            }
          </p>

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
                      Abrazando Fase + Neutro
                    </button>
                    <button
                      type="button"
                      aria-pressed=${est.modoPinza === 'resta' ? 'true' : 'false'}
                      @click=${() => vm.fugaVm.actualizar({ modoPinza: 'resta' })}
                    >
                      Restar Fase y Neutro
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
              : est.submodo === 'megohmetro'
                ? html`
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

                    <div
                      class="chips-fila"
                      role="group"
                      aria-label="Fondo de escala del megóhmetro"
                    >
                      ${fondosEscala.map(
                        (f) => html`
                          <button
                            type="button"
                            class=${`chip m3-num ${est.fondoEscalaMohm === f ? 'activo' : ''}`}
                            aria-pressed=${est.fondoEscalaMohm === f ? 'true' : 'false'}
                            @click=${() => vm.fugaVm.actualizar({ fondoEscalaMohm: f })}
                          >
                            ${est.fondoEscalaMohm === f ? iconoCheck() : null} &gt;${f} MΩ
                          </button>
                        `,
                      )}
                    </div>

                    ${(
                      [
                        {
                          clave: 'lineaTierra',
                          label: 'Línea – Tierra (MΩ)',
                          val: est.lineaTierra,
                        },
                        {
                          clave: 'neutroTierra',
                          label: 'Neutro – Tierra (MΩ)',
                          val: est.neutroTierra,
                        },
                        {
                          clave: 'lineaNeutro',
                          label: 'Línea – Neutro (MΩ)',
                          val: est.lineaNeutro,
                        },
                      ] as const
                    ).map(
                      (item) => html`
                        <div class="fila-par-mega">
                          <button
                            type="button"
                            class="m3-field-btn"
                            @click=${() =>
                              this.abrirTeclado(
                                item.label,
                                'MΩ',
                                item.val?.valorMohm ?? null,
                                (v) =>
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
                                valorMohm: est.fondoEscalaMohm,
                                mayorQueEscala: true,
                              })}
                          >
                            &gt;${est.fondoEscalaMohm}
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
                : html`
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

                    <div class="m3-segmented" role="group" aria-label="Clase del diferencial">
                      ${clasesRcd.map(
                        (cl) => html`
                          <button
                            type="button"
                            aria-pressed=${est.claseDiferencial === cl ? 'true' : 'false'}
                            @click=${() => vm.fugaVm.actualizar({ claseDiferencial: cl })}
                          >
                            Tipo ${cl}
                          </button>
                        `,
                      )}
                    </div>

                    <div
                      class="m3-segmented"
                      role="group"
                      aria-label="Tipo temporal de diferencial"
                    >
                      <button
                        type="button"
                        aria-pressed=${est.tipoTemporalDiferencial === 'general' ? 'true' : 'false'}
                        @click=${() => vm.fugaVm.actualizar({ tipoTemporalDiferencial: 'general' })}
                      >
                        General (instant.)
                      </button>
                      <button
                        type="button"
                        aria-pressed=${est.tipoTemporalDiferencial === 'selectivo_s' ? 'true' : 'false'}
                        @click=${() =>
                          vm.fugaVm.actualizar({ tipoTemporalDiferencial: 'selectivo_s' })}
                      >
                        Selectivo (Tipo S)
                      </button>
                    </div>

                    ${
                      est.claseDiferencial !== 'AC'
                        ? html`
                            <div
                              class="m3-segmented"
                              role="group"
                              aria-label="Forma de onda de ensayo"
                            >
                              ${formasOnda.map(
                                (fo) => html`
                                  <button
                                    type="button"
                                    aria-pressed=${est.formaOndaEnsayo === fo.id ? 'true' : 'false'}
                                    @click=${() => vm.fugaVm.actualizar({ formaOndaEnsayo: fo.id })}
                                  >
                                    ${fo.label}
                                  </button>
                                `,
                              )}
                            </div>
                          `
                        : null
                    }

                    <div class="m3-field-group">
                      <span class="m3-field-label">Botón de prueba mecánica (Test)</span>
                      <div class="m3-segmented" role="group" aria-label="Botón Test mecánico">
                        ${opcionesTest.map(
                          (op) => html`
                            <button
                              type="button"
                              aria-pressed=${est.botonTest === op.id ? 'true' : 'false'}
                              @click=${() => vm.fugaVm.actualizar({ botonTest: op.id })}
                            >
                              ${op.label}
                            </button>
                          `,
                        )}
                      </div>
                    </div>

                    <div class="m3-field-group">
                      <span class="m3-field-label"
                        >Prueba de no-disparo a
                        ${formatearNumeroAr(resDif.factorNoDisparo, resDif.factorNoDisparo === 0.35 ? 2 : 1)}
                        × I<sub>Δn</sub></span
                      >
                      <div class="m3-segmented" role="group" aria-label="Prueba no-disparo">
                        ${opcionesMedioIn.map(
                          (op) => html`
                            <button
                              type="button"
                              aria-pressed=${est.pruebaMedioIn === op.id ? 'true' : 'false'}
                              @click=${() => vm.fugaVm.actualizar({ pruebaMedioIn: op.id })}
                            >
                              ${op.label}
                            </button>
                          `,
                        )}
                      </div>
                    </div>

                    <div class="grilla-2">
                      <button
                        type="button"
                        class="m3-field-btn"
                        @click=${() =>
                          this.abrirTeclado('Tiempo 1× a 0°', 'ms', est.tiempo1x0Ms, (v) =>
                            vm.fugaVm.actualizar({ tiempo1x0Ms: Math.max(0, v) }),
                          )}
                      >
                        <small>1 × I<sub>Δn</sub> (0°)</small>
                        <span>
                          ${est.tiempo1x0Ms !== null ? `${formatearNumeroAr(est.tiempo1x0Ms, 0)} ms` : 'Cargar'}
                        </span>
                      </button>

                      <button
                        type="button"
                        class="m3-field-btn"
                        @click=${() =>
                          this.abrirTeclado('Tiempo 1× a 180°', 'ms', est.tiempo1x180Ms, (v) =>
                            vm.fugaVm.actualizar({ tiempo1x180Ms: Math.max(0, v) }),
                          )}
                      >
                        <small>1 × I<sub>Δn</sub> (180°)</small>
                        <span>
                          ${est.tiempo1x180Ms !== null ? `${formatearNumeroAr(est.tiempo1x180Ms, 0)} ms` : 'Cargar'}
                        </span>
                      </button>

                      <button
                        type="button"
                        class="m3-field-btn"
                        @click=${() =>
                          this.abrirTeclado('Tiempo 5× (0°)', 'ms', est.tiempo5xMs, (v) =>
                            vm.fugaVm.actualizar({ tiempo5xMs: Math.max(0, v) }),
                          )}
                      >
                        <small>5 × I<sub>Δn</sub> (0°)</small>
                        <span>
                          ${est.tiempo5xMs !== null ? `${formatearNumeroAr(est.tiempo5xMs, 0)} ms` : 'Cargar'}
                        </span>
                      </button>

                      <button
                        type="button"
                        class="m3-field-btn"
                        @click=${() =>
                          this.abrirTeclado('Corriente de rampa', 'mA', est.corrienteRampaMa, (v) =>
                            vm.fugaVm.actualizar({ corrienteRampaMa: Math.max(0, v) }),
                          )}
                      >
                        <small>Rampa (mA)</small>
                        <span>
                          ${est.corrienteRampaMa !== null ? `${formatearNumeroAr(est.corrienteRampaMa, 1)} mA` : 'Opcional'}
                        </span>
                      </button>
                    </div>

                    <details class="bloque-extra">
                      <summary>
                        Más ensayos del probador (2×, 5× 180°, tensión U<sub>f</sub> /
                        U<sub>L</sub>) y limpiar
                      </summary>
                      <div class="cuerpo-extra">
                        <div class="m3-segmented" role="group" aria-label="Tensión límite UL">
                          <button
                            type="button"
                            aria-pressed=${est.tensionLimiteContactoV === 24 ? 'true' : 'false'}
                            @click=${() => vm.fugaVm.actualizar({ tensionLimiteContactoV: 24 })}
                          >
                            U<sub>L</sub> = 24 V (húmedo/obra)
                          </button>
                          <button
                            type="button"
                            aria-pressed=${est.tensionLimiteContactoV === 50 ? 'true' : 'false'}
                            @click=${() => vm.fugaVm.actualizar({ tensionLimiteContactoV: 50 })}
                          >
                            U<sub>L</sub> = 50 V (seco)
                          </button>
                        </div>

                        <div class="grilla-2">
                          <button
                            type="button"
                            class="m3-field-btn"
                            @click=${() =>
                              this.abrirTeclado('Tiempo 2× IΔn', 'ms', est.tiempo2xMs, (v) =>
                                vm.fugaVm.actualizar({ tiempo2xMs: Math.max(0, v) }),
                              )}
                          >
                            <small>2 × I<sub>Δn</sub> (ms)</small>
                            <span>
                              ${est.tiempo2xMs !== null ? `${formatearNumeroAr(est.tiempo2xMs, 0)} ms` : 'Opcional'}
                            </span>
                          </button>

                          <button
                            type="button"
                            class="m3-field-btn"
                            @click=${() =>
                              this.abrirTeclado('Tiempo 5× a 180°', 'ms', est.tiempo5x180Ms, (v) =>
                                vm.fugaVm.actualizar({ tiempo5x180Ms: Math.max(0, v) }),
                              )}
                          >
                            <small>5 × I<sub>Δn</sub> (180°)</small>
                            <span>
                              ${est.tiempo5x180Ms !== null ? `${formatearNumeroAr(est.tiempo5x180Ms, 0)} ms` : 'Opcional'}
                            </span>
                          </button>

                          <button
                            type="button"
                            class="m3-field-btn"
                            @click=${() =>
                              this.abrirTeclado(
                                'Tensión de contacto Uf medida',
                                'V',
                                est.tensionContactoUfV,
                                (v) => vm.fugaVm.actualizar({ tensionContactoUfV: Math.max(0, v) }),
                              )}
                          >
                            <small>Tensión U<sub>f</sub> medida</small>
                            <span>
                              ${est.tensionContactoUfV !== null ? `${formatearNumeroAr(est.tensionContactoUfV, 1)} V` : 'Opcional'}
                            </span>
                          </button>

                          <button
                            type="button"
                            class="m3-btn m3-btn-outlined"
                            @click=${() => vm.fugaVm.limpiarEnsayoDiferencial()}
                          >
                            Limpiar ensayo
                          </button>
                        </div>
                      </div>
                    </details>
                  `
          }

          <div class="m3-field-group">
            <label class="m3-field-label" for="sector-fuga"
              >Circuito / tablero / diferencial (para informe)</label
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
