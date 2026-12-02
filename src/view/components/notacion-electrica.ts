import { html, type TemplateResult } from 'lit';

/** Mapa de subíndices Unicode a dígitos ASCII para renderizar con `<sub>` consistente. */
const MAPA_SUB_UNICODE: Readonly<Record<string, string>> = {
  '₀': '0',
  '₁': '1',
  '₂': '2',
  '₃': '3',
};

/**
 * Expresión regular para detectar símbolos electrotécnicos con subíndice o superíndice:
 * - `IΔn` → `I<sub>Δn</sub>`
 * - `I_z`, `I_z0`, `I_b`, `I_n`, `I_Δn`, `Z_s`, `Z_s,op`, `R_A`, `U_L`, `U_c`, `k_t`, `k_a`,
 *   `Q_c`, `ΔU_R`, `ΔU_X`, `ΔT_fases`, `T_caliente`, `θ_0`, `ρ_Cu,θ`, `R_PE`, `R_F`, `u_inst`
 * - Subíndices Unicode (`V₁`, `I₁²`, `U₀`, `R₀`, `θ₀`, `φ₁`) → `<sub>` (y `<sup>2</sup>` si aplica)
 * - Potencias (`I²t`, `k²S²`, `R²`, `10⁻³`, `°C⁻¹`) → `<sup>` reales
 */
const PATRON_NOTACION =
  /(?<![A-Za-z0-9ÁÉÍÓÚáéíóúÑñ_])(?:(I)Δn\b|(Δ[UVTZ]|[IUVRZSPQLTkθργxαu])_([A-Za-z0-9ΔθáéíóúñÁÉÍÓÚÑ]+(?:[,–-][A-Za-z0-9ΔθáéíóúñÁÉÍÓÚÑ]+)*)|([A-Za-zΔθρφ])([₀₁₂₃])([²])?|([RIVkS])²|(10)⁻³|(°C)⁻¹)/g;

/**
 * Convierte un texto técnico plano en fragmentos Lit con `<sub>` y `<sup>` reales,
 * sin usar `innerHTML` (100 % seguro frente a XSS y compatible con CSP estricto).
 */
export function renderTextoElectrico(texto: string): readonly (string | TemplateResult)[] {
  const partes: Array<string | TemplateResult> = [];
  let ultimoIndice = 0;

  for (const coincidencia of texto.matchAll(PATRON_NOTACION)) {
    const inicio = coincidencia.index ?? 0;
    if (inicio > ultimoIndice) {
      partes.push(texto.slice(ultimoIndice, inicio));
    }

    const [
      completo,
      baseIdn,
      baseSub,
      subindice,
      baseUni,
      subUni,
      cuadUni,
      baseSup2,
      baseDiez,
      baseGrado,
    ] = coincidencia;

    if (baseIdn) {
      partes.push(html`<span class="simb-elec">I<sub>Δn</sub></span>`);
    } else if (baseSub && subindice) {
      partes.push(html`<span class="simb-elec">${baseSub}<sub>${subindice}</sub></span>`);
    } else if (baseUni && subUni) {
      const digito = MAPA_SUB_UNICODE[subUni] ?? subUni;
      partes.push(
        cuadUni
          ? html`<span class="simb-elec">${baseUni}<sub>${digito}</sub><sup>2</sup></span>`
          : html`<span class="simb-elec">${baseUni}<sub>${digito}</sub></span>`,
      );
    } else if (baseSup2) {
      partes.push(html`<span class="simb-elec">${baseSup2}<sup>2</sup></span>`);
    } else if (baseDiez) {
      partes.push(html`<span class="simb-elec">10<sup>−3</sup></span>`);
    } else if (baseGrado) {
      partes.push(html`<span class="simb-elec">°C<sup>−1</sup></span>`);
    } else {
      partes.push(completo);
    }

    ultimoIndice = inicio + completo.length;
  }

  if (ultimoIndice < texto.length) {
    partes.push(texto.slice(ultimoIndice));
  }

  return partes;
}
