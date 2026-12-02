import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import { formatearNumeroAr } from '../../model/core/formato.js';
import type { EntradaTransparencia } from '../../model/core/tipos.js';
import { SECCIONES_COMERCIALES_IEC_MM2 } from '../../model/modulos/caida-tension/norma-iec60364.js';
import {
  FACTORES_SUELO_KS_IEC,
  METODOS_INSTALACION_IEC,
  obtenerInfoMetodoInstalacion,
  type MetodoInstalacionIec,
} from '../../model/modulos/tablero-protecciones/ampacidad-iec60364.js';
import {
  CALIBRES_ITM_COMERCIALES_A,
  type CurvaMagneticaItm,
} from '../../model/modulos/tablero-protecciones/calculo-tablero.js';
import type { ManoDominante } from '../../model/repositorios/interfaces.js';
import type { AppViewModel } from '../../viewmodel/app-vm.js';
import type { EstadoTableroVm } from '../../viewmodel/tablero-vm.js';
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
 * Pantalla 4: Tablero e I_z (Coordinación Cable–ITM / Cortocircuito + Balance / Neutro / kVAr + Termografía ΔT).
 * Mantiene 1 sola pantalla directa operable con una mano frente al tablero.
 */
export class IebaVistaTablero extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    appVm: { attribute: false },
    mano: { type: String },
    estado: { state: true },
  };

  /** Estilos Material 3 limpios y compactos. */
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
        font-size: 1.85rem;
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
        padding: 6px 0 12px;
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
    `,
  ];

  /** Referencia al ViewModel raíz. */
  declare appVm: AppViewModel | null;
  /** Preferencia de mano. */
  declare mano: ManoDominante;
  /** Instantánea reactiva del TableroViewModel. */
  declare estado: EstadoTableroVm | null;

  private cancelarSub: (() => void) | null = null;

  /** Inicializa propiedades por defecto. */
  constructor() {
    super();
    this.appVm = null;
    this.mano = 'derecha';
    this.estado = null;
  }

  /** Suscribe la vista al TableroViewModel. */
  protected override willUpdate(cambiadas: Map<string, unknown>): void {
    if (cambiadas.has('appVm')) {
      this.cancelarSub?.();
      this.cancelarSub = null;
      if (this.appVm) {
        this.estado = this.appVm.tableroVm.estado.obtener();
        this.cancelarSub = this.appVm.tableroVm.estado.suscribir((nuevo) => {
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
  private verTransparencia(entrada: EntradaTransparencia): void {
    this.dispatchEvent(
      new CustomEvent('ver-transparencia', {
        detail: { entradas: [entrada] },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Guarda el resultado activo de Tablero en el cuaderno de Obra / Informe. */
  private guardarEnInforme(est: EstadoTableroVm, vm: AppViewModel): void {
    if (est.submodo === 'cable_itm') {
      const r = est.resultadoItm;
      void vm.informeVm.agregarEntrada({
        sector: est.sector.trim() || 'Coordinación Cable–ITM',
        tipo: 'tablero_protecciones',
        valorPrincipal: `I_z = ${formatearNumeroAr(r.corrienteAdmisibleIzA, 1)} A · ITM ${est.calibreItmInA} A (${est.curvaItm}) · Z_s,op ≤ ${formatearNumeroAr(r.zLazoMaxOperativaOhm, 2)} Ω`,
        datosEntrada: `${est.conductoresPorFase} × ${formatearNumeroAr(est.seccionMm2, 1)} mm² ${est.material} (${est.aislamiento === 'pvc_70' ? 'PVC 70 °C' : 'XLPE 90 °C'}, ${est.metodoInstalacion}, ${est.conductoresCargados} cond.) · I_b = ${formatearNumeroAr(est.corrienteProyectoIbA, 1)} A · I_z0 = ${formatearNumeroAr(est.ampacidadBaseIz0A, 1)} A (k_t=${formatearNumeroAr(est.factorTemperaturaKt, 2)}, k_a=${formatearNumeroAr(est.factorAgrupamientoKa, 2)}${est.factorSueloKs !== 1 ? `, k_s=${formatearNumeroAr(est.factorSueloKs, 2)}` : ''})`,
        zona: r.zona,
        conclusion: r.resumen,
      });
    } else if (est.submodo === 'balance_kvar') {
      const r = est.resultadoBalance;
      void vm.informeVm.agregarEntrada({
        sector: est.sector.trim() || 'Balance trifásico',
        tipo: 'tablero_protecciones',
        valorPrincipal: `Deseq. ${formatearNumeroAr(r.porcentajeDesequilibrio, 0)} % · I_N teor. ${formatearNumeroAr(r.iNeutroTeorica50HzA, 1)} A${est.iNeutroMedidaA !== null ? ` vs med. ${formatearNumeroAr(est.iNeutroMedidaA, 1)} A` : ''} · Q_c ${formatearNumeroAr(r.potenciaCapacitivaKvar, 2)} kVAr`,
        datosEntrada: `L1 ${formatearNumeroAr(est.iL1A, 1)} A · L2 ${formatearNumeroAr(est.iL2A, 1)} A · L3 ${formatearNumeroAr(est.iL3A, 1)} A · cos φ ${formatearNumeroAr(est.cosPhiActual, 2)} → ${formatearNumeroAr(est.cosPhiObjetivo, 2)}`,
        zona: r.zona,
        conclusion: r.resumen,
      });
    } else {
      const r = est.resultadoTermografia;
      void vm.informeVm.agregarEntrada({
        sector: est.sector.trim() || 'Termografía bornera',
        tipo: 'tablero_protecciones',
        valorPrincipal: `T = ${formatearNumeroAr(est.tempCalienteC, 0)} °C (ΔT_fases ${formatearNumeroAr(r.deltaTFasesC, 0)} °C · carga ${formatearNumeroAr(r.porcentajeCarga, 0)} %)`,
        datosEntrada: `Ref. sana ${formatearNumeroAr(est.tempReferenciaSanaC, 0)} °C · Amb. ${formatearNumeroAr(est.tempAmbienteC, 0)} °C · I ${formatearNumeroAr(est.corrienteTermoA, 1)} / ${formatearNumeroAr(est.corrienteRefTermoA, 0)} A`,
        zona: r.zona,
        conclusion: r.resumen,
      });
    }
  }

  /** Renderiza la pantalla única de Tablero e I_z. */
  override render(): TemplateResult {
    const est = this.estado;
    const vm = this.appVm;
    if (!est || !vm) return html`<div class="contenedor"></div>`;

    const rItm = est.resultadoItm;
    const rBal = est.resultadoBalance;
    const rTer = est.resultadoTermografia;
    const infoMetodo = obtenerInfoMetodoInstalacion(est.metodoInstalacion);
    const curvas: readonly CurvaMagneticaItm[] = ['B', 'C', 'D'];

    const zonaActual =
      est.submodo === 'cable_itm'
        ? rItm.zona
        : est.submodo === 'balance_kvar'
          ? rBal.zona
          : rTer.zona;
    const etiquetaZona =
      est.submodo === 'cable_itm'
        ? rItm.etiquetaZona
        : est.submodo === 'balance_kvar'
          ? rBal.etiquetaZona
          : rTer.etiquetaZona;
    const resumen =
      est.submodo === 'cable_itm'
        ? rItm.resumen
        : est.submodo === 'balance_kvar'
          ? rBal.resumen
          : rTer.resumen;
    const hipotesis =
      est.submodo === 'cable_itm'
        ? rItm.hipotesis
        : est.submodo === 'balance_kvar'
          ? rBal.hipotesis
          : rTer.hipotesis;
    const transparencia =
      est.submodo === 'cable_itm'
        ? rItm.transparencia
        : est.submodo === 'balance_kvar'
          ? rBal.transparencia
          : rTer.transparencia;

    return html`
      <div class="contenedor">
        <!-- RESULTADO INSTANTÁNEO ARRIBA -->
        <section class="hero" aria-label="Diagnóstico de tablero y protecciones">
          <div class="hero-cabecera">
            <span class="m3-title-small">
              ${
                est.submodo === 'cable_itm'
                  ? html`Coordinación Cable–ITM (I<sub>b</sub> ≤ I<sub>n</sub> ≤ I<sub>z</sub>)`
                  : est.submodo === 'balance_kvar'
                    ? html`Balance trifásico, Neutro (I<sub>N</sub>) y Q<sub>c</sub>`
                    : html`Termografía en bornera (ΔT)`
              }
            </span>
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
              ${etiquetaZona}
            </span>
          </div>

          <div class="cifra-principal m3-num">
            ${
              est.submodo === 'cable_itm'
                ? html`I<sub>z</sub> = ${formatearNumeroAr(rItm.corrienteAdmisibleIzA, 1)} A`
                : est.submodo === 'balance_kvar'
                  ? html`Desbalance ${formatearNumeroAr(rBal.porcentajeDesequilibrio, 0)} % ·
                    ${formatearNumeroAr(rBal.potenciaActivaKw, 1)} kW`
                  : html`ΔT<sub>fases</sub> = +${formatearNumeroAr(rTer.deltaTFasesC, 0)} °C
                      (${formatearNumeroAr(est.tempCalienteC, 0)} °C)`
            }
          </div>

          ${
            est.submodo === 'cable_itm'
              ? html`
                  <div class="pildora m3-num">
                    <span>
                      Disparo mag. (${est.curvaItm}):
                      <strong
                        >I<sub>a</sub> = ${formatearNumeroAr(rItm.corrienteDisparoMagneticoIaA, 0)}
                        A</strong
                      >
                    </span>
                    <span>
                      Z<sub>s,op</sub> (2/3):
                      <strong>≤ ${formatearNumeroAr(rItm.zLazoMaxOperativaOhm, 2)} Ω</strong>
                    </span>
                    ${
                      rItm.corrienteCortoFinLineaA !== null
                        ? html`
                            <span>
                              I<sub>k,fin</sub>:
                              <strong
                                >≈ ${formatearNumeroAr(rItm.corrienteCortoFinLineaA, 0)} A</strong
                              >
                            </span>
                          `
                        : null
                    }
                  </div>
                `
              : est.submodo === 'balance_kvar'
                ? html`
                    <div class="pildora m3-num">
                      <span>
                        I<sub>N</sub> esperada (50 Hz):
                        <strong>${formatearNumeroAr(rBal.iNeutroTeorica50HzA, 1)} A</strong>
                      </span>
                      <span>
                        Compensación Q<sub>c</sub>:
                        <strong>${formatearNumeroAr(rBal.potenciaCapacitivaKvar, 2)} kVAr</strong>
                      </span>
                    </div>
                  `
                : html`
                    <div class="pildora m3-num">
                      <span>
                        ΔT<sub>amb</sub>:
                        <strong>+${formatearNumeroAr(rTer.deltaTAmbienteC, 0)} °C</strong>
                      </span>
                      <span>
                        Carga I / I<sub>ref</sub>:
                        <strong>${formatearNumeroAr(rTer.porcentajeCarga, 0)} %</strong>
                      </span>
                    </div>
                  `
          }

          <p class="m3-body">${renderTextoElectrico(resumen)}</p>

          ${hipotesis.map(
            (h) => html`
              <div class="hipotesis">
                <strong>${renderTextoElectrico(h.titulo)}</strong>
                <p class="m3-body">${renderTextoElectrico(h.explicacion)}</p>
                <p class="siguiente">
                  Siguiente verificación: ${renderTextoElectrico(h.siguienteMedicion)}
                </p>
              </div>
            `,
          )}
        </section>

        <!-- ENTRADAS EN ZONA DE PULGAR -->
        <section class="m3-card" aria-label="Datos de tablero y protecciones">
          <div class="m3-segmented" role="group" aria-label="Herramienta de tablero">
            <button
              type="button"
              aria-pressed=${est.submodo === 'cable_itm' ? 'true' : 'false'}
              @click=${() => vm.tableroVm.actualizar({ submodo: 'cable_itm' })}
            >
              ${est.submodo === 'cable_itm' ? iconoCheck() : null} Cable y Térmica
            </button>
            <button
              type="button"
              aria-pressed=${est.submodo === 'balance_kvar' ? 'true' : 'false'}
              @click=${() => vm.tableroVm.actualizar({ submodo: 'balance_kvar' })}
            >
              ${est.submodo === 'balance_kvar' ? iconoCheck() : null} Balance / kVAr
            </button>
            <button
              type="button"
              aria-pressed=${est.submodo === 'termografia' ? 'true' : 'false'}
              @click=${() => vm.tableroVm.actualizar({ submodo: 'termografia' })}
            >
              ${est.submodo === 'termografia' ? iconoCheck() : null} Calor (ΔT)
            </button>
          </div>

          <p class="guia-modo">
            ${
              est.submodo === 'cable_itm'
                ? html`Verifica I<sub>b</sub> ≤ I<sub>n</sub> ≤ I<sub>z</sub> (corriente de carga,
                    calibre ITM y corriente admisible corregida del cable) y el lazo Z<sub
                      >s,op</sub
                    >
                    para disparo magnético.`
                : est.submodo === 'balance_kvar'
                  ? html`Calcula el desbalance entre L1, L2 y L3, la corriente esperada en Neutro
                      (I<sub>N</sub>) para detectar 3º armónico y el capacitor Q<sub>c</sub>
                      (kVAr).`
                  : html`Compara la temperatura del borne (T<sub>caliente</sub>) frente a una fase
                    sana y la corriente de carga para distinguir borne flojo de sobrecarga.`
            }
          </p>

          ${
            est.submodo === 'cable_itm'
              ? html`
                  <!-- CONFIGURACIÓN CONSTRUCTIVA DEL CABLE Y TENDIDO (IEC 60364-5-52 / AEA) -->
                  <div class="m3-field-group">
                    <label class="m3-field-label" for="metodo-inst-tablero"
                      >Método constructivo de instalación</label
                    >
                    <select
                      id="metodo-inst-tablero"
                      class="m3-select"
                      .value=${est.metodoInstalacion}
                      @change=${(ev: Event) =>
                        vm.tableroVm.actualizar({
                          metodoInstalacion: (ev.target as HTMLSelectElement)
                            .value as MetodoInstalacionIec,
                        })}
                    >
                      ${METODOS_INSTALACION_IEC.map(
                        (m) => html`
                          <option value=${m.id} ?selected=${est.metodoInstalacion === m.id}>
                            ${m.etiquetaCorta}
                          </option>
                        `,
                      )}
                    </select>
                  </div>

                  <div class="grilla-3">
                    <button
                      type="button"
                      class="m3-field-btn"
                      @click=${() =>
                        vm.tableroVm.actualizar({
                          material: est.material === 'cobre' ? 'aluminio' : 'cobre',
                        })}
                    >
                      <small>Conductor</small>
                      <span>${est.material === 'cobre' ? 'Cobre (Cu)' : 'Aluminio (Al)'}</span>
                    </button>

                    <button
                      type="button"
                      class="m3-field-btn"
                      @click=${() =>
                        vm.tableroVm.actualizar({
                          aislamiento: est.aislamiento === 'pvc_70' ? 'xlpe_90' : 'pvc_70',
                        })}
                    >
                      <small>Aislación</small>
                      <span>${est.aislamiento === 'pvc_70' ? 'PVC 70 °C' : 'XLPE 90 °C'}</span>
                    </button>

                    <button
                      type="button"
                      class="m3-field-btn"
                      @click=${() =>
                        vm.tableroVm.actualizar({
                          conductoresCargados: est.conductoresCargados === 2 ? 3 : 2,
                        })}
                    >
                      <small>Cargados</small>
                      <span>${est.conductoresCargados === 2 ? '2 (Mono)' : '3 (Tri)'}</span>
                    </button>
                  </div>

                  <div class="chips-fila" role="group" aria-label="Sección del cable">
                    ${SECCIONES_COMERCIALES_IEC_MM2.map((s) => {
                      const activo = Math.abs(s - est.seccionMm2) < 1e-6;
                      return html`
                        <button
                          type="button"
                          class=${`chip m3-num ${activo ? 'activo' : ''}`}
                          aria-pressed=${activo ? 'true' : 'false'}
                          @click=${() => vm.tableroVm.actualizar({ seccionMm2: s })}
                        >
                          ${activo ? iconoCheck() : null}
                          ${formatearNumeroAr(s, s % 1 === 0 ? 0 : 1)} mm²
                        </button>
                      `;
                    })}
                  </div>

                  <div class="chips-fila" role="group" aria-label="Calibre ITM">
                    ${CALIBRES_ITM_COMERCIALES_A.map(
                      (inA) => html`
                        <button
                          type="button"
                          class=${`chip m3-num ${est.calibreItmInA === inA ? 'activo' : ''}`}
                          aria-pressed=${est.calibreItmInA === inA ? 'true' : 'false'}
                          @click=${() => vm.tableroVm.actualizar({ calibreItmInA: inA })}
                        >
                          ${est.calibreItmInA === inA ? iconoCheck() : null} I<sub>n</sub> ${inA} A
                        </button>
                      `,
                    )}
                  </div>

                  <div class="m3-segmented" role="group" aria-label="Curva magnética del ITM">
                    ${curvas.map(
                      (c) => html`
                        <button
                          type="button"
                          aria-pressed=${est.curvaItm === c ? 'true' : 'false'}
                          @click=${() => vm.tableroVm.actualizar({ curvaItm: c })}
                        >
                          Curva ${c} (${c === 'B' ? '5×' : c === 'C' ? '10×' : '20×'})
                        </button>
                      `,
                    )}
                  </div>

                  <div class="grilla-2">
                    <button
                      type="button"
                      class="m3-field-btn"
                      @click=${() =>
                        this.abrirTeclado(
                          'Corriente de carga (Ib)',
                          'A',
                          est.corrienteProyectoIbA,
                          (v) => vm.tableroVm.actualizar({ corrienteProyectoIbA: Math.max(0, v) }),
                        )}
                    >
                      <small>Carga (I<sub>b</sub>)</small>
                      <span>${formatearNumeroAr(est.corrienteProyectoIbA, 1)} A</span>
                    </button>

                    <button
                      type="button"
                      class="m3-field-btn"
                      @click=${() =>
                        this.abrirTeclado(
                          'Ampacidad base de tabla (Iz0 — editable AEA 90364)',
                          'A',
                          est.ampacidadBaseIz0A,
                          (v) =>
                            vm.tableroVm.actualizar({
                              ampacidadBaseIz0A: Math.max(1, v),
                              iz0VerificadaUsuario: true,
                              origenIz0: 'manual_usuario',
                            }),
                        )}
                    >
                      <small>
                        I<sub>z0</sub> (${est.iz0VerificadaUsuario ? 'AEA verif.' : 'Ref. IEC'})
                      </small>
                      <span>${formatearNumeroAr(est.ampacidadBaseIz0A, 1)} A</span>
                    </button>

                    <button
                      type="button"
                      class="m3-field-btn"
                      @click=${() =>
                        this.abrirTeclado(
                          infoMetodo.esEnterrado
                            ? 'Temperatura del terreno (°C)'
                            : 'Temperatura ambiente (°C)',
                          '°C',
                          est.tempAmbienteDisenoC,
                          (v) =>
                            vm.tableroVm.actualizar({
                              tempAmbienteDisenoC: Math.min(65, Math.max(-10, v)),
                            }),
                          true,
                        )}
                    >
                      <small>
                        ${infoMetodo.esEnterrado ? 'Temp. suelo' : 'Temp. amb.'} → k<sub>t</sub>
                      </small>
                      <span
                        >${formatearNumeroAr(est.tempAmbienteDisenoC, 0)} °C
                        (${formatearNumeroAr(est.factorTemperaturaKt, 2)})</span
                      >
                    </button>

                    <button
                      type="button"
                      class="m3-field-btn"
                      @click=${() =>
                        this.abrirTeclado(
                          'Cantidad de circuitos agrupados',
                          'circ.',
                          est.circuitosAgrupados,
                          (v) =>
                            vm.tableroVm.actualizar({
                              circuitosAgrupados: Math.min(20, Math.max(1, Math.round(v))),
                            }),
                        )}
                    >
                      <small>Agrupados → k<sub>a</sub></small>
                      <span
                        >${est.circuitosAgrupados} circ.
                        (${formatearNumeroAr(est.factorAgrupamientoKa, 2)})</span
                      >
                    </button>
                  </div>

                  ${
                    infoMetodo.esEnterrado
                      ? html`
                          <div class="m3-field-group">
                            <label class="m3-field-label" for="suelo-ks-tablero"
                              >Resistividad térmica del terreno → k<sub>s</sub></label
                            >
                            <select
                              id="suelo-ks-tablero"
                              class="m3-select"
                              .value=${String(est.resistividadTerrenoKmPorW)}
                              @change=${(ev: Event) =>
                                vm.tableroVm.actualizar({
                                  resistividadTerrenoKmPorW: Number(
                                    (ev.target as HTMLSelectElement).value,
                                  ),
                                })}
                            >
                              ${FACTORES_SUELO_KS_IEC.map(
                                (f) => html`
                                  <option
                                    value=${String(f.resistividadKmPorW)}
                                    ?selected=${
                                      Math.abs(
                                        f.resistividadKmPorW - est.resistividadTerrenoKmPorW,
                                      ) < 1e-6
                                    }
                                  >
                                    ${f.etiqueta} (factor ${formatearNumeroAr(f.factorKs, 2)})
                                  </option>
                                `,
                              )}
                            </select>
                          </div>
                        `
                      : null
                  }
                  ${
                    est.presetsAmpacidadAea.length > 0
                      ? html`
                          <div
                            class="chips-fila"
                            role="group"
                            aria-label="Ampacidades AEA cargadas"
                          >
                            ${est.presetsAmpacidadAea.map(
                              (p) => html`
                                <button
                                  type="button"
                                  class="chip m3-num"
                                  @click=${() =>
                                    vm.tableroVm.actualizar({
                                      ampacidadBaseIz0A: p.amperios,
                                      iz0VerificadaUsuario: p.estadoTabla === 'verificado_usuario',
                                      origenIz0: 'manual_usuario',
                                    })}
                                >
                                  ${p.etiqueta}: ${formatearNumeroAr(p.amperios, 0)} A
                                </button>
                              `,
                            )}
                          </div>
                        `
                      : null
                  }

                  <details class="afinar">
                    <summary>
                      Cortocircuito (Z<sub>s</sub>), paralelo (n) y factores k<sub>t</sub> / k<sub
                        >a</sub
                      >
                      manuales
                    </summary>
                    <div class="afinar-cuerpo">
                      <p class="m3-body">${infoMetodo.descripcionObra}.</p>
                      <div class="grilla-2">
                        <button
                          type="button"
                          class="m3-field-btn"
                          @click=${() =>
                            this.abrirTeclado(
                              'Impedancia de lazo en fin de línea (Zs)',
                              'Ω',
                              est.zLazoFinLineaOhm,
                              (v) =>
                                vm.tableroVm.actualizar({
                                  zLazoFinLineaOhm: v > 0 ? v : null,
                                }),
                            )}
                        >
                          <small>Z<sub>s</sub> fin de línea</small>
                          <span>
                            ${
                              est.zLazoFinLineaOhm !== null
                                ? `${formatearNumeroAr(est.zLazoFinLineaOhm, 2)} Ω`
                                : 'Opcional'
                            }
                          </span>
                        </button>

                        <button
                          type="button"
                          class="m3-field-btn"
                          @click=${() =>
                            this.abrirTeclado(
                              'Conductores en paralelo por fase (n)',
                              'cond.',
                              est.conductoresPorFase,
                              (v) =>
                                vm.tableroVm.actualizar({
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
                          @click=${() =>
                            this.abrirTeclado(
                              'Factor de temperatura manual (kt)',
                              '',
                              est.factorTemperaturaKt,
                              (v) =>
                                vm.tableroVm.actualizar({
                                  factorTemperaturaKt: Math.min(1.5, Math.max(0.2, v)),
                                }),
                            )}
                        >
                          <small>k<sub>t</sub> manual</small>
                          <span>${formatearNumeroAr(est.factorTemperaturaKt, 2)}</span>
                        </button>

                        <button
                          type="button"
                          class="m3-field-btn"
                          @click=${() =>
                            this.abrirTeclado(
                              'Factor de agrupamiento manual (ka)',
                              '',
                              est.factorAgrupamientoKa,
                              (v) =>
                                vm.tableroVm.actualizar({
                                  factorAgrupamientoKa: Math.min(1, Math.max(0.2, v)),
                                }),
                            )}
                        >
                          <small>k<sub>a</sub> manual</small>
                          <span>${formatearNumeroAr(est.factorAgrupamientoKa, 2)}</span>
                        </button>
                      </div>
                    </div>
                  </details>
                `
              : est.submodo === 'balance_kvar'
                ? html`
                    <div class="grilla-3">
                      <button
                        type="button"
                        class="m3-field-btn"
                        @click=${() =>
                          this.abrirTeclado('Corriente Fase L1', 'A', est.iL1A, (v) =>
                            vm.tableroVm.actualizar({ iL1A: Math.max(0, v) }),
                          )}
                      >
                        <small>I<sub>L1</sub></small>
                        <span>${formatearNumeroAr(est.iL1A, 1)} A</span>
                      </button>
                      <button
                        type="button"
                        class="m3-field-btn"
                        @click=${() =>
                          this.abrirTeclado('Corriente Fase L2', 'A', est.iL2A, (v) =>
                            vm.tableroVm.actualizar({ iL2A: Math.max(0, v) }),
                          )}
                      >
                        <small>I<sub>L2</sub></small>
                        <span>${formatearNumeroAr(est.iL2A, 1)} A</span>
                      </button>
                      <button
                        type="button"
                        class="m3-field-btn"
                        @click=${() =>
                          this.abrirTeclado('Corriente Fase L3', 'A', est.iL3A, (v) =>
                            vm.tableroVm.actualizar({ iL3A: Math.max(0, v) }),
                          )}
                      >
                        <small>I<sub>L3</sub></small>
                        <span>${formatearNumeroAr(est.iL3A, 1)} A</span>
                      </button>
                    </div>

                    <div class="grilla-2">
                      <button
                        type="button"
                        class="m3-field-btn"
                        @click=${() =>
                          this.abrirTeclado(
                            'Corriente en Neutro (pinza True-RMS)',
                            'A',
                            est.iNeutroMedidaA,
                            (v) => vm.tableroVm.actualizar({ iNeutroMedidaA: Math.max(0, v) }),
                          )}
                      >
                        <small>I<sub>N</sub> medida (True-RMS)</small>
                        <span>
                          ${
                            est.iNeutroMedidaA !== null
                              ? `${formatearNumeroAr(est.iNeutroMedidaA, 1)} A`
                              : 'Opcional (3º arm.)'
                          }
                        </span>
                      </button>

                      <button
                        type="button"
                        class="m3-field-btn"
                        @click=${() =>
                          this.abrirTeclado(
                            'Factor de potencia (cos φ)',
                            '',
                            est.cosPhiActual,
                            (v) =>
                              vm.tableroVm.actualizar({
                                cosPhiActual: Math.min(1, Math.max(0.2, v)),
                              }),
                          )}
                      >
                        <small>Factor potencia (cos φ)</small>
                        <span>${formatearNumeroAr(est.cosPhiActual, 2)}</span>
                      </button>
                    </div>
                  `
                : html`
                    <div class="m3-banner warn">
                      ${iconoAdvertencia()}
                      <span>
                        Emisividad: no apuntes sobre cobre brillante. Medí sobre la aislación de PVC
                        o cinta aisladora negra mate (ε ≈ 0,95).
                      </span>
                    </div>

                    <div class="grilla-3">
                      <button
                        type="button"
                        class="m3-field-btn"
                        @click=${() =>
                          this.abrirTeclado(
                            'Temp. punto caliente',
                            '°C',
                            est.tempCalienteC,
                            (v) => vm.tableroVm.actualizar({ tempCalienteC: v }),
                            true,
                          )}
                      >
                        <small>Borne caliente</small>
                        <span>${formatearNumeroAr(est.tempCalienteC, 0)} °C</span>
                      </button>
                      <button
                        type="button"
                        class="m3-field-btn"
                        @click=${() =>
                          this.abrirTeclado(
                            'Temp. fase sana',
                            '°C',
                            est.tempReferenciaSanaC,
                            (v) => vm.tableroVm.actualizar({ tempReferenciaSanaC: v }),
                            true,
                          )}
                      >
                        <small>Cable sano</small>
                        <span>${formatearNumeroAr(est.tempReferenciaSanaC, 0)} °C</span>
                      </button>
                      <button
                        type="button"
                        class="m3-field-btn"
                        @click=${() =>
                          this.abrirTeclado(
                            'Temp. ambiente',
                            '°C',
                            est.tempAmbienteC,
                            (v) => vm.tableroVm.actualizar({ tempAmbienteC: v }),
                            true,
                          )}
                      >
                        <small>Temp. ambiente</small>
                        <span>${formatearNumeroAr(est.tempAmbienteC, 0)} °C</span>
                      </button>
                    </div>

                    <div class="grilla-2">
                      <button
                        type="button"
                        class="m3-field-btn"
                        @click=${() =>
                          this.abrirTeclado(
                            'Corriente medida en ese cable',
                            'A',
                            est.corrienteTermoA,
                            (v) => vm.tableroVm.actualizar({ corrienteTermoA: Math.max(0, v) }),
                          )}
                      >
                        <small>Corriente medida</small>
                        <span>${formatearNumeroAr(est.corrienteTermoA, 1)} A</span>
                      </button>
                      <button
                        type="button"
                        class="m3-field-btn"
                        @click=${() =>
                          this.abrirTeclado(
                            'Corriente de referencia (In o Iz)',
                            'A',
                            est.corrienteRefTermoA,
                            (v) => vm.tableroVm.actualizar({ corrienteRefTermoA: Math.max(1, v) }),
                          )}
                      >
                        <small>I<sub>ref</sub> (I<sub>n</sub> / I<sub>z</sub>)</small>
                        <span>${formatearNumeroAr(est.corrienteRefTermoA, 0)} A</span>
                      </button>
                    </div>
                  `
          }

          <div class="m3-field-group">
            <label class="m3-field-label" for="sector-tablero"
              >Tablero / circuito (para informe)</label
            >
            <input
              id="sector-tablero"
              class="m3-input"
              type="text"
              .value=${est.sector}
              @input=${(ev: Event) =>
                vm.tableroVm.actualizar({ sector: (ev.target as HTMLInputElement).value })}
            />
          </div>

          <div class=${`fila-acciones ${this.mano === 'izquierda' ? 'zurda' : ''}`}>
            <button
              type="button"
              class="m3-btn m3-btn-text"
              @click=${() => this.verTransparencia(transparencia)}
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

if (!customElements.get('ieba-vista-tablero')) {
  customElements.define('ieba-vista-tablero', IebaVistaTablero);
}
