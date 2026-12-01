import { LitElement, css, html, type PropertyDeclarations, type TemplateResult } from 'lit';
import type { EntradaTransparencia } from '../../model/core/tipos.js';

/**
 * Panel de transparencia metrológica: exhibe cada fórmula empleada, los valores sustituidos
 * y todos los supuestos explícitos detrás del resultado.
 */
export class IebaPanelTransparencia extends LitElement {
  /** Declaración de propiedades reactivas. */
  static override properties: PropertyDeclarations = {
    entradas: { attribute: false },
  };

  /** Estilos limpios con alto contraste y tipografía monoespaciada para fórmulas. */
  static override styles = css`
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
      padding: 8px 10px;
      border-radius: var(--md-sys-shape-small);
      background: var(--md-sys-color-surface-container-highest);
      font-family: var(--md-sys-typescale-mono);
      font-size: 0.85rem;
      overflow-x: auto;
    }

    dl {
      margin: 0 0 10px;
      display: grid;
      grid-template-columns: auto 1fr;
      gap: 4px 12px;
      font-size: 0.88rem;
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
      color: var(--md-sys-color-on-surface-variant);
    }
  `;

  /** Lista de bloques de transparencia a mostrar. */
  declare entradas: readonly EntradaTransparencia[];

  /** Inicializa lista vacía. */
  constructor() {
    super();
    this.entradas = [];
  }

  /** Renderiza las fórmulas, valores y supuestos. */
  override render(): TemplateResult {
    return html`
      <div class="lista">
        ${this.entradas.map(
          (e) => html`
            <article class="bloque">
              <h3>${e.titulo}</h3>
              <p class="formula">${e.formula}</p>
              <dl>
                ${e.valoresUsados.map(
                  (v) => html`
                    <dt>${v.nombre}</dt>
                    <dd>${v.valor}</dd>
                  `,
                )}
              </dl>
              <strong>Supuestos:</strong>
              <ul>
                ${e.supuestos.map((s) => html`<li>${s}</li>`)}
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
