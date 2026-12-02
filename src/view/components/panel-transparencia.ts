import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import type { EntradaTransparencia } from '../../model/core/tipos.js';
import { RESET_SHADOW_CSS } from '../styles/shadow-reset.js';
import { renderTextoElectrico } from './notacion-electrica.js';

/**
 * Panel de transparencia metrológica: exhibe cada fórmula empleada, los valores sustituidos
 * y todos los supuestos explícitos detrás del resultado con subíndices y potencias tipográficas.
 */
export class IebaPanelTransparencia extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    entradas: { attribute: false },
  };

  /** Estilos limpios con alto contraste y tipografía matemática legible para fórmulas. */
  static override styles = [
    RESET_SHADOW_CSS,
    css`
      :host {
        display: block;
      }

      .lista {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }

      .bloque {
        padding: 12px;
        border-radius: var(--md-sys-shape-medium);
        background: var(--md-sys-color-surface-container-low);
        border: 1px solid var(--md-sys-color-outline-variant);
      }

      h3 {
        margin: 0 0 8px;
        font-size: 0.98rem;
      }

      .formula {
        margin: 0 0 10px;
        padding: 10px 12px;
        border-radius: var(--md-sys-shape-small);
        background: var(--md-sys-color-surface-container-highest);
        font-family: var(--md-sys-typescale-mono);
        font-size: 0.88rem;
        line-height: 1.6;
        overflow-x: auto;
      }

      dl {
        margin: 0 0 10px;
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 6px 12px;
        font-size: 0.88rem;
        line-height: 1.45;
      }

      dt {
        font-weight: 700;
        color: var(--md-sys-color-on-surface-variant);
      }

      dd {
        margin: 0;
        font-family: var(--md-sys-typescale-mono);
      }

      ul {
        margin: 4px 0 0;
        padding-left: 18px;
        font-size: 0.86rem;
        line-height: 1.45;
        color: var(--md-sys-color-on-surface-variant);
      }
    `,
  ];

  /** Lista de bloques de transparencia a mostrar. */
  declare entradas: readonly EntradaTransparencia[];

  /** Inicializa lista vacía. */
  constructor() {
    super();
    this.entradas = [];
  }

  /** Renderiza las fórmulas, valores y supuestos con notación electrotécnica bien formateada. */
  override render(): TemplateResult {
    return html`
      <div class="lista">
        ${this.entradas.map(
          (e) => html`
            <article class="bloque">
              <h3>${renderTextoElectrico(e.titulo)}</h3>
              <p class="formula">${renderTextoElectrico(e.formula)}</p>
              <dl>
                ${e.valoresUsados.map(
                  (v) => html`
                    <dt>${renderTextoElectrico(v.nombre)}</dt>
                    <dd>${renderTextoElectrico(v.valor)}</dd>
                  `,
                )}
              </dl>
              <strong>Supuestos:</strong>
              <ul>
                ${e.supuestos.map((s) => html`<li>${renderTextoElectrico(s)}</li>`)}
              </ul>
            </article>
          `,
        )}
      </div>
    `;
  }
}

if (!customElements.get('ieba-panel-transparencia')) {
  customElements.define('ieba-panel-transparencia', IebaPanelTransparencia);
}
