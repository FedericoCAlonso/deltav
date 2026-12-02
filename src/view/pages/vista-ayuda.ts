import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import type { DestinoNavegacion } from '../../viewmodel/app-vm.js';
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
      'Arriba ves al instante cuántos voltios caen, qué tensión llega a la boca y qué cable mínimo sugiere la norma.',
      'Si tocás «Ver térmica», llevás ese mismo cable y corriente directo a la pantalla Tablero.',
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
        nombre: 'Tierra y Lazo (con tensión)',
        explicacion:
          'Dos pruebas: 1) Jabalina en esquema TT (verifica que la puesta a tierra no supere la tensión segura con tu disyuntor); 2) Lazo Tablero vs Boca (resta lo que viene de la calle para aislar tu circuito).',
      },
    ],
  },
  {
    id: 'fuga',
    titulo: '3. Fuga / MΩ (Disyuntor que salta y Aislación)',
    resumen:
      'Ayuda a encontrar por qué salta un interruptor diferencial: midiendo fuga en vivo, probando aislación sin luz o ensayando el propio disyuntor.',
    cuandoUsarla:
      'Cuando salta el disyuntor sin razón aparente, hay humedad en cañerías, o necesitás verificar tiempos de disparo de un diferencial.',
    pasos: [
      'Elegí qué instrumento tenés en la mano: Pinza de fugas (en vivo), Megóhmetro (sin luz) o Probador de diferenciales.',
      'Cargá el valor que marca el equipo y la sensibilidad del disyuntor (lo más común en viviendas es 30 mA).',
      'Arriba te muestra el diagnóstico y qué prueba concreta hacer a continuación para acorralar la falla.',
    ],
    submodos: [
      {
        nombre: 'Pinza (mA en vivo)',
        explicacion:
          'Abrazá Fase y Neutro JUNTOS con la pinza de fugas. Si supera la mitad del disyuntor (15 mA en uno de 30 mA), puede disparar en cualquier momento.',
      },
      {
        nombre: 'Megóhmetro (MΩ sin luz)',
        explicacion:
          'Con luz cortada y artefactos/LEDs desconectados, cargá las lecturas Línea–Tierra, Neutro–Tierra y Línea–Neutro. Te indica qué par tiene pérdida.',
      },
      {
        nombre: 'Disyuntor (tiempos ms)',
        explicacion:
          'Cargá los tiempos de disparo del probador (0,5× no debe saltar; 1× a 0° y 180°; 5×; y rampa). Te ayuda a saber si el disyuntor está gastado o si hay una fuga en la casa.',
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
          'Controla que la térmica sea mayor que tu carga pero menor que lo que aguanta el cable (ya corregido por temperatura y cables juntos). También muestra el lazo máximo para disparo rápido.',
      },
      {
        nombre: 'Balance / kVAr',
        explicacion:
          'Cargás la corriente de L1, L2 y L3: calcula el desbalance, la corriente esperada en el Neutro (si medís mucho más, avisa posible 3º armónico de LEDs/PCs) y el capacitor (kVAr) para corregir cos φ.',
      },
      {
        nombre: 'Calor (ΔT)',
        explicacion:
          'Comparás la temperatura del borne caliente contra otra fase sana y la corriente real: te dice si es un borne flojo o una sobrecarga.',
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

/** Diccionario en lenguaje cotidiano de siglas y símbolos que aparecen en la app. */
const GLOSARIO_OBRA: readonly { readonly termino: string; readonly significado: string }[] = [
  {
    termino: 'Verde / Amarillo / Rojo',
    significado:
      'Verde («Compatible»): coincide con lo esperado. Amarillo («No concluyente»): está en el borde o con margen de error alto, conviene repetir o afinar. Rojo («Claramente fuera»): se aparta de lo esperado y conviene revisar.',
  },
  {
    termino: 'ΔV o ΔU (Caída de tensión)',
    significado:
      'Cuántos voltios se pierden en el camino por resistencia del cable. Si salen 220 V del tablero y llegan 215 V a la boca, la caída es 5 V (2,3 %).',
  },
  {
    termino: 'PVC 70 °C vs XLPE 90 °C',
    significado:
      'Tipo de aislación del cable. Un cable común unipolar (IRAM NM 247-3) es PVC 70 °C; uno subterráneo o multipolar tipo Sintenax suele ser PVC 70 °C o XLPE 90 °C.',
  },
  {
    termino: 'cos φ (Factor de potencia)',
    significado:
      'Qué parte de la corriente hace trabajo útil. Estufa/horno ≈ 1,00; vivienda normal ≈ 0,90; motores/aires ≈ 0,80–0,85.',
  },
  {
    termino: 'I_b · I_n · I_z',
    significado:
      'I_b: corriente real de tu carga. I_n: calibre de la térmica (ej. 16 A). I_z: corriente máxima que aguanta el cable ya corregida. Siempre debe cumplirse I_b ≤ I_n ≤ I_z.',
  },
  {
    termino: 'Curva B / C / D (Térmica)',
    significado:
      'Qué tan rápido dispara por cortocircuito: B a 5 veces su calibre (cables largos/iluminación), C a 10 veces (uso general vivienda), D a 20 veces (motores pesados).',
  },
  {
    termino: 'IΔn (mA del disyuntor)',
    significado:
      'Sensibilidad del interruptor diferencial (30 mA para protección de personas). Puede disparar legítimamente a partir de la mitad (15 mA).',
  },
  {
    termino: 'R_A y Z_s (Tierra y Lazo)',
    significado:
      'R_A es la resistencia de la jabalina de tierra (con telurímetro). Z_s es la impedancia de todo el lazo medida con tensión (incluye transformador, cables y jabalina).',
  },
  {
    termino: '«A verificar AEA 90364»',
    significado:
      'La app nunca inventa límites legales: te permite cargar o confirmar tus tablas de AEA 90364 en el ícono de Ajustes (tuerca arriba a la derecha).',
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
                  <h3>Estás en: ${guiaActual.titulo}</h3>
                  <p class="m3-body">${guiaActual.resumen}</p>
                  <ol class="lista-pasos">
                    ${guiaActual.pasos.map((p) => html`<li>${p}</li>`)}
                  </ol>
                  ${guiaActual.submodos.map(
                    (s) => html`
                      <div class="submodo-item"><strong>${s.nombre}:</strong> ${s.explicacion}</div>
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
                  <span>${item.situacion}</span>
                  <small>→ ${item.donde}</small>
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
                  <strong>${g.titulo}</strong>
                  <p class="m3-body">${g.resumen}</p>
                  <p class="m3-body"><em>Cuándo usarla:</em> ${g.cuandoUsarla}</p>
                </div>
              `,
            )}
          </div>
        </details>

        <!-- 4. DICCIONARIO DE SIGLAS Y COLORES -->
        <details class="acordeon">
          <summary>Qué significa cada sigla, símbolo y color</summary>
          <div class="acordeon-cuerpo">
            ${GLOSARIO_OBRA.map(
              (g) => html`
                <div class="glosario-item"><strong>${g.termino}:</strong> ${g.significado}</div>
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
