import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import type { DestinoNavegacion } from '../../viewmodel/app-vm.js';
import { renderTextoElectrico } from '../components/notacion-electrica.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';

/**
 * Definición de ayuda en español llano para cada una de las 5 pantallas de la calculadora.
 */
interface GuiaPantalla {
  readonly id: DestinoNavegacion;
  readonly titulo: string;
  readonly resumen: string;
  readonly cuandoUsarla: string;
  readonly pasos: readonly string[];
  readonly submodos: readonly { readonly nombre: string; readonly explicacion: string }[];
}

/** Guías prácticas de cada pantalla, redactadas para lectura rápida en obra. */
const GUIAS_PANTALLAS: readonly GuiaPantalla[] = [
  {
    id: 'caida',
    titulo: '1. Caída ΔV (Elegir cable o verificar tensión)',
    resumen:
      'Calcula cuántos voltios se pierden en un cable y qué sección mínima conviene usar, o compara la tensión real que mediste en obra.',
    cuandoUsarla:
      'Cuando estás diseñando un circuito nuevo, o cuando al prender un aire/estufa baja mucho la tensión en una boca.',
    pasos: [
      'Elegí el modo arriba de los botones: «Calcular cable», «Tablero vs Boca» o «Misma boca».',
      'Tocá el calibre del cable (1,5 mm², 2,5 mm², etc.), el largo en metros y la corriente en amperios.',
      'Arriba ves al instante ΔU en voltios y %, la tensión en boca y la sección mínima sugerida.',
      'Si tocás «Ver I_z / ITM», llevás esa misma sección y corriente directo a la pantalla Tablero.',
    ],
    submodos: [
      {
        nombre: 'Calcular cable',
        explicacion:
          'Para diseñar: te dice cuánto cae con el cable elegido y cuál es la sección mínima (usando PVC 70 °C o XLPE 90 °C según norma IEC 60364-5-52).',
      },
      {
        nombre: 'Tablero vs Boca',
        explicacion:
          'Con la carga prendida, medí la tensión en el tablero y después en la boca. La app te avisa si la pérdida coincide con el cable o si hay un empalme flojo.',
      },
      {
        nombre: 'Misma boca (estando solo)',
        explicacion:
          'En un solo toma: medí la tensión sin carga, enchufá una carga conocida (ej. caloventor) y medí de nuevo. Como eso incluye toda la línea desde la calle, podés abrir «Descontar tablero» para aislar solo tu circuito.',
      },
    ],
  },
  {
    id: 'lazo',
    titulo: '2. Lazo Ω (Cables sin luz y Jabalina / Tierra)',
    resumen:
      'Verifica cables con la luz cortada (continuidad y empalmes flojos) o chequea la jabalina de puesta a tierra y el lazo con tensión.',
    cuandoUsarla:
      'Cuando querés comprobar si un cable está bien empalmado, saber cuántos metros mide un caño embutido, o verificar la puesta a tierra.',
    pasos: [
      'En «Sin tensión (Ω)»: cortá la luz, puenteá la punta del cable (ej. Línea y Neutro), medí en ohmios y cargá la lectura.',
      'La app te dice si coincide con el largo declarado y a cuántos metros de cable equivale esa lectura.',
      'Si dio alto, desplegá «Separar Fase, Neutro y Tierra» (3 lecturas) o «Buscar empalme flojo por bocas» para ubicar exactamente qué cable o caja falla.',
    ],
    submodos: [
      {
        nombre: 'Sin tensión (Ω)',
        explicacion:
          'Con circuito desenergizado. Compara tu lectura contra lo esperado para ese calibre y largo, y permite despejar cada conductor por separado.',
      },
      {
        nombre: 'PAT / Lazo Z_s (con tensión)',
        explicacion:
          'Dos pruebas: 1) Puesta a tierra R_A en esquema TT (verifica R_A · I_Δn ≤ U_L con margen operativo IEC 61557-3); 2) Lazo diferencial ΔZ_s entre tablero y boca (resta la red aguas arriba para aislar tu tramo).',
      },
    ],
  },
  {
    id: 'fuga',
    titulo: '3. Fuga / ID (Pinza, Megóhmetro y Diferencial)',
    resumen:
      'Ayuda a encontrar por qué salta un interruptor diferencial y evalúa prueba por prueba (PASA / NO PASA) los resultados del probador de diferenciales.',
    cuandoUsarla:
      'Cuando salta el diferencial sin razón aparente, hay humedad en cañerías, o ensayás un diferencial (AC/A/F/B, General o Tipo S) para protocolo.',
    pasos: [
      'Elegí la pestaña: Pinza (mA en vivo), Megóhmetro (MΩ sin luz) o Diferencial (ID).',
      'En Diferencial (ID): elegí sensibilidad I_Δn (10–500 mA), clase (AC/A/F/B) y tipo (General/S), y cargá Test, 0,5×, 1× (0°/180°), 2×, 5×, rampa y U_f.',
      'Arriba ves al instante si PASA o NO PASA prueba por prueba según IEC 61008-1 / IEC 61557-6.',
    ],
    submodos: [
      {
        nombre: 'Pinza (mA en vivo)',
        explicacion:
          'Abrazá Fase y Neutro JUNTOS con la pinza de fugas. Si supera la mitad del diferencial (15 mA en uno de 30 mA), puede disparar en cualquier momento.',
      },
      {
        nombre: 'Megóhmetro (MΩ sin luz)',
        explicacion:
          'Con luz cortada y artefactos/LEDs desconectados, cargá las lecturas Línea–Tierra, Neutro–Tierra y Línea–Neutro. Te indica qué par tiene pérdida.',
      },
      {
        nombre: 'Diferencial (ID)',
        explicacion:
          'Evaluación completa PASA / NO PASA: botón Test, tensión U_f ≤ U_L, no-disparo (0,5× o 0,35× en CC pulsante), tiempos a 1×, 2× y 5× (0°/180°) y ventana de rampa según clase AC/A/F/B.',
      },
    ],
  },
  {
    id: 'tablero',
    titulo: '4. Tablero (Térmica, Balance trifásico y Calor)',
    resumen:
      'Comprueba que la térmica proteja al cable, revisa el equilibrio de un tablero trifásico y analiza puntos calientes en bornes.',
    cuandoUsarla:
      'Cuando elegís el calibre de una térmica, cuando un tablero trifásico salta o calienta el neutro, o cuando medís temperatura en borneras.',
    pasos: [
      'Elegí arriba: «Cable y Térmica», «Balance / kVAr» o «Calor (ΔT)».',
      'Tocá los valores (calibre de térmica, corriente, temperaturas) con el teclado de abajo.',
      'Leé el semáforo y la verificación sugerida arriba.',
    ],
    submodos: [
      {
        nombre: 'Cable y Térmica',
        explicacion:
          'Verifica la coordinación I_b ≤ I_n ≤ I_z (corriente de carga, calibre del ITM y corriente admisible corregida I_z = I_z0 · k_t · k_a), la corriente de disparo magnético I_a y el lazo máximo operativo Z_s,op.',
      },
      {
        nombre: 'Balance / kVAr',
        explicacion:
          'Con I_L1, I_L2 e I_L3 calcula el desbalance, la corriente esperada en Neutro (I_N a 50 Hz; si la medida True-RMS es muy superior, alerta posible 3º armónico) y la potencia capacitiva Q_c en kVAr.',
      },
      {
        nombre: 'Calor (ΔT)',
        explicacion:
          'Compara ΔT_fases (borne caliente vs fase sana), ΔT_amb y el grado de carga I / I_ref para diferenciar un borne flojo de una sobrecarga.',
      },
    ],
  },
  {
    id: 'informe',
    titulo: '5. Informe (Cuaderno de obra, WhatsApp, PDF y Excel)',
    resumen:
      'Junta todo lo que fuiste tocando en «Guardar» desde las demás pantallas, separado por obra, listo para enviar al cliente o imprimir.',
    cuandoUsarla:
      'Al terminar una visita o presupuesto, para mandar un resumen prolijo por WhatsApp, imprimir un PDF sin internet o bajar una planilla Excel (CSV).',
    pasos: [
      'Desde cualquier calculadora, tocá «Guardar»: la app guarda automáticamente el resultado, la norma y el instrumento.',
      'En Informe elegí el formato: «WhatsApp» (corto para el cliente), «Técnico / PDF» (completo) o «SRT 900/15» (ordenado por rubros de protocolo).',
      'Tocá «Copiar», «PDF / Imprimir» o «CSV». Podés manejar varias obras distintas tocando «+ Nueva obra».',
    ],
    submodos: [],
  },
];

/** Guía rápida "¿Qué uso según mi problema en obra?". */
const ATAJOS_PROBLEMA: readonly {
  readonly situacion: string;
  readonly donde: string;
  readonly destino: DestinoNavegacion;
}[] = [
  {
    situacion: 'Quiero saber qué sección de cable poner para un circuito nuevo',
    donde: 'Caída ΔV → Calcular cable',
    destino: 'caida',
  },
  {
    situacion: 'Cuando prende un aire o estufa baja mucho la tensión',
    donde: 'Caída ΔV → Tablero vs Boca o Misma boca',
    destino: 'caida',
  },
  {
    situacion: 'Quiero chequear si la térmica elegida protege bien al cable',
    donde: 'Tablero → Cable y Térmica',
    destino: 'tablero',
  },
  {
    situacion: 'Quiero detectar un empalme flojo o medir un cable sin luz',
    donde: 'Lazo Ω → Sin tensión (Ω)',
    destino: 'lazo',
  },
  {
    situacion: 'Tengo que verificar una jabalina de puesta a tierra',
    donde: 'Lazo Ω → Tierra y Lazo (con tensión)',
    destino: 'lazo',
  },
  {
    situacion: 'Salta el disyuntor y quiero saber si es fuga o el aparato',
    donde: 'Fuga / MΩ → Pinza, Megóhmetro o Disyuntor',
    destino: 'fuga',
  },
  {
    situacion: 'Un tablero trifásico calienta el neutro o un borne está caliente',
    donde: 'Tablero → Balance / kVAr o Calor (ΔT)',
    destino: 'tablero',
  },
  {
    situacion: 'Quiero mandar lo medido al cliente o armar un PDF / Excel',
    donde: 'Informe',
    destino: 'informe',
  },
];

/** Diccionario técnico con símbolos, subíndices y fórmulas clave que aparecen en la app. */
const GLOSARIO_OBRA: readonly { readonly termino: string; readonly significado: string }[] = [
  {
    termino: 'Verde / Amarillo / Rojo',
    significado:
      'Verde («Compatible»): coincide con lo esperado dentro de tolerancia e incertidumbre. Amarillo («No concluyente»): en el borde o con margen de error alto, conviene afinar o repetir. Rojo («Claramente fuera»): se aparta significativamente de lo esperado.',
  },
  {
    termino: 'ΔU, ΔU_R y ΔU_X',
    significado:
      'ΔU es la caída de tensión total (en V y %). Se compone de la caída resistiva ΔU_R (por resistencia del conductor) y la caída reactiva ΔU_X (por reactancia inductiva x = 0,08 Ω/km, obligatoria desde Cu ≥ 35 mm² o Al ≥ 70 mm²).',
  },
  {
    termino: 'γ (Conductividad) y θ (Temperatura)',
    significado:
      'γ es la conductividad eléctrica del conductor en m/(Ω·mm²). Según IEC 60364-5-52 se calcula conservadoramente a temperatura máxima del aislamiento (PVC 70 °C: 48,47 Cu / 29,67 Al; XLPE 90 °C: 45,49 Cu / 27,80 Al), nunca a 20 °C. Con afinación térmica se calcula θ real usando θ_0 e I_máx.',
  },
  {
    termino: 'I_b · I_n · I_z0 · I_z',
    significado:
      'I_b: corriente de proyecto/carga del circuito. I_n: calibre nominal del interruptor termomagnético (ITM). I_z0: corriente admisible base de tabla AEA 90364. I_z: corriente admisible corregida del cable (I_z = I_z0 · k_t · k_a). Debe cumplirse siempre I_b ≤ I_n ≤ I_z.',
  },
  {
    termino: 'k_t, k_a y k_s (Factores de corrección)',
    significado:
      'k_t corrige la ampacidad por temperatura ambiente/suelo respecto a la base de tabla (IEC 30 °C aire / 20 °C suelo; AEA 40 °C aire / 25 °C suelo). k_a reduce la ampacidad por circuitos agrupados en el mismo caño o bandeja. k_s aplica a cables enterrados (D1/D2) según resistividad térmica del terreno.',
  },
  {
    termino: 'I_a, Curvas B / C / D e I²t ≤ k²S²',
    significado:
      'I_a es la corriente de disparo magnético instantáneo del ITM (Curva B: 5·I_n, Curva C: 10·I_n, Curva D: 20·I_n). I²t ≤ k²S² verifica que el cable soporte la energía térmica del cortocircuito antes de que abra la protección.',
  },
  {
    termino: 'Z_s, Z_s,op, ΔZ_s e I_k,est',
    significado:
      'Z_s es la impedancia total del lazo de falla medida con tensión. Z_s,op es el límite operativo aplicando margen 2/3 (IEC 61557-3) para asegurar disparo magnético. ΔZ_s = Z_boca − Z_TS aísla solo tu tramo. I_k,est es la corriente presunta de cortocircuito estimada.',
  },
  {
    termino: 'R_A, U_L y U_c (Puesta a tierra TT)',
    significado:
      'R_A es la resistencia del electrodo de puesta a tierra (jabalina). U_L es la tensión límite de contacto convencional (24 V en locales húmedos/obra o 50 V en secos). U_c = R_A · I_Δn es la tensión de contacto estimada y debe cumplir R_A · I_Δn ≤ U_L.',
  },
  {
    termino: 'I_Δn (Sensibilidad del diferencial)',
    significado:
      'Corriente diferencial residual asignada (ej. 30 mA para protección de personas). A 0,5·I_Δn no debe disparar; en rampa debe actuar entre 0,5·I_Δn y 1,0·I_Δn; a 1·I_Δn y 5·I_Δn debe abrir dentro de los tiempos IEC 61008.',
  },
  {
    termino: 'I_N, cos φ y Q_c (kVAr)',
    significado:
      'I_N es la corriente por el conductor neutro; si la lectura True-RMS supera ampliamente la teórica a 50 Hz, indica presencia de 3º armónico (cargas electrónicas/LED). cos φ es el factor de potencia y Q_c (en kVAr) es la potencia capacitiva necesaria para compensarlo.',
  },
  {
    termino: 'R_0 y R² (Linealidad por bocas)',
    significado:
      'En el ensayo multipunto R(x) = R_0 + m·x, R_0 representa la resistencia fija en tablero/borneras y R² mide qué tan alineadas están las bocas (un salto brusco delata un empalme flojo en una caja puntual).',
  },
  {
    termino: 'ΔT_fases, ΔT_amb e I_ref (Termografía)',
    significado:
      'ΔT_fases es la diferencia entre el borne caliente y una fase sana de referencia; ΔT_amb es la elevación sobre temperatura ambiente. Contrastado con I / I_ref separa calentamiento por falso contacto (borne flojo) de una sobrecarga.',
  },
  {
    termino: '«A verificar AEA 90364»',
    significado:
      'La app nunca inventa límites reglamentarios: permite cargar y confirmar tus propias tablas de AEA 90364 desde Ajustes (ícono de engranaje arriba a la derecha).',
  },
];

/**
 * Hoja de Ayuda interactiva: explica en lenguaje llano de obra qué hace cada pantalla,
 * cómo elegir la herramienta correcta según el problema y qué significa cada sigla.
 */
export class IebaVistaAyuda extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    destinoActual: { type: String },
  };

  /** Estilos Material 3 limpios y fáciles de escanear en obra. */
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

      .destacado {
        padding: 14px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-secondary-container);
        color: var(--md-sys-color-on-secondary-container);
        display: flex;
        flex-direction: column;
        gap: 8px;
      }

      .destacado h3,
      .bloque h3 {
        margin: 0;
        font-size: 1rem;
      }

      .lista-pasos {
        margin: 0;
        padding-left: 20px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        font-size: var(--md-sys-typescale-body-medium-size);
      }

      .submodo-item {
        padding: 8px 10px;
        border-radius: var(--md-sys-shape-small);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
        font-size: var(--md-sys-typescale-body-small-size);
      }

      .atajo-btn {
        width: 100%;
        text-align: left;
        padding: 10px 12px;
        min-height: var(--ieba-touch-min);
        border-radius: var(--md-sys-shape-small);
        border: 1px solid var(--md-sys-color-outline-variant);
        background: var(--md-sys-color-surface);
        color: var(--md-sys-color-on-surface);
        display: flex;
        flex-direction: column;
        gap: 2px;
        cursor: pointer;
        touch-action: manipulation;
      }

      .atajo-btn small {
        color: var(--md-sys-color-primary);
        font-weight: 600;
        font-size: var(--md-sys-typescale-label-medium-size);
      }

      details.acordeon {
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface);
        border: 1px solid var(--md-sys-color-outline-variant);
        padding: 2px 12px;
      }

      details.acordeon summary {
        display: flex;
        align-items: center;
        min-height: var(--ieba-touch-min);
        font-size: var(--md-sys-typescale-label-large-size);
        font-weight: 600;
        color: var(--md-sys-color-primary);
        cursor: pointer;
        list-style: none;
      }

      .acordeon-cuerpo {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 4px 0 12px;
        font-size: var(--md-sys-typescale-body-small-size);
      }

      .glosario-item {
        padding: 8px 10px;
        border-radius: var(--md-sys-shape-small);
        background: var(--md-sys-color-surface-container-low);
      }
    `,
  ];

  /** Pantalla actualmente abierta por el usuario para resaltar su guía arriba de todo. */
  declare destinoActual: DestinoNavegacion;

  /** Inicializa el destino por defecto. */
  constructor() {
    super();
    this.destinoActual = 'caida';
  }

  /** Pide al shell saltar directamente a la pantalla sugerida y cerrar la ayuda. */
  private irADestino(destino: DestinoNavegacion): void {
    this.dispatchEvent(
      new CustomEvent('ir-desde-ayuda', {
        detail: { destino },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** Renderiza la ayuda contextual, el buscador por problema, las 5 guías y el glosario. */
  override render(): TemplateResult {
    const guiaActual =
      GUIAS_PANTALLAS.find((g) => g.id === this.destinoActual) ?? GUIAS_PANTALLAS[0];

    return html`
      <div class="contenedor">
        <!-- 1. GUÍA DIRECTA DE LA PANTALLA DONDE ESTÁS PARADO -->
        ${
          guiaActual
            ? html`
                <section class="destacado" aria-label="Ayuda de esta pantalla">
                  <h3>Estás en: ${renderTextoElectrico(guiaActual.titulo)}</h3>
                  <p class="m3-body">${renderTextoElectrico(guiaActual.resumen)}</p>
                  <ol class="lista-pasos">
                    ${guiaActual.pasos.map((p) => html`<li>${renderTextoElectrico(p)}</li>`)}
                  </ol>
                  ${guiaActual.submodos.map(
                    (s) => html`
                      <div class="submodo-item">
                        <strong>${renderTextoElectrico(s.nombre)}:</strong>
                        ${renderTextoElectrico(s.explicacion)}
                      </div>
                    `,
                  )}
                </section>
              `
            : null
        }

        <!-- 2. ¿QUÉ HERRAMIENTA USO SEGÚN MI PROBLEMA? -->
        <details class="acordeon" open>
          <summary>¿Qué pantalla uso según mi problema? (tocá para ir)</summary>
          <div class="acordeon-cuerpo">
            ${ATAJOS_PROBLEMA.map(
              (item) => html`
                <button
                  type="button"
                  class="atajo-btn"
                  @click=${() => this.irADestino(item.destino)}
                >
                  <span>${renderTextoElectrico(item.situacion)}</span>
                  <small>→ ${renderTextoElectrico(item.donde)}</small>
                </button>
              `,
            )}
          </div>
        </details>

        <!-- 3. EXPLICACIÓN DE CADA UNA DE LAS 5 PANTALLAS -->
        <details class="acordeon">
          <summary>Explicación de las 5 pantallas paso a paso</summary>
          <div class="acordeon-cuerpo">
            ${GUIAS_PANTALLAS.map(
              (g) => html`
                <div class="glosario-item">
                  <strong>${renderTextoElectrico(g.titulo)}</strong>
                  <p class="m3-body">${renderTextoElectrico(g.resumen)}</p>
                  <p class="m3-body">
                    <em>Cuándo usarla:</em> ${renderTextoElectrico(g.cuandoUsarla)}
                  </p>
                </div>
              `,
            )}
          </div>
        </details>

        <!-- 4. DICCIONARIO DE SÍMBOLOS, FÓRMULAS Y COLORES -->
        <details class="acordeon" open>
          <summary>Definición de símbolos, subíndices y fórmulas</summary>
          <div class="acordeon-cuerpo">
            ${GLOSARIO_OBRA.map(
              (g) => html`
                <div class="glosario-item">
                  <strong>${renderTextoElectrico(g.termino)}:</strong>
                  ${renderTextoElectrico(g.significado)}
                </div>
              `,
            )}
          </div>
        </details>
      </div>
    `;
  }
}

if (!customElements.get('ieba-vista-ayuda')) {
  customElements.define('ieba-vista-ayuda', IebaVistaAyuda);
}
