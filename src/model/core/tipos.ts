/**
 * Tipo de material conductor contemplado en el módulo v1.
 */
export type MaterialConductor = 'cobre' | 'aluminio';

/**
 * Constantes físicas configurables de un material conductor a temperatura de referencia (20 °C).
 */
export interface ConstantesMaterial {
  /** Resistividad eléctrica a 20 °C en Ω·mm²/m. */
  readonly rho20OhmMm2PorM: number;
  /** Coeficiente térmico de resistencia a 20 °C en 1/°C (K⁻¹). */
  readonly alpha20PorC: number;
  /** Temperatura de referencia en °C (usualmente 20 °C). */
  readonly temperaturaReferenciaC: number;
  /** Incertidumbre relativa opcional de resistividad en % (por defecto 0 para cálculo nominal exacto). */
  readonly toleranciaRhoPorcentaje: number;
  /** Descripción documentada de la fuente de la constante. */
  readonly fuente: string;
}

/**
 * Constantes por defecto documentadas para cobre y aluminio.
 * El usuario puede editarlas en Ajustes para adaptarlas a datos de fabricante o ensayo.
 */
export const CONSTANTES_MATERIAL_DEFECTO: Readonly<Record<MaterialConductor, ConstantesMaterial>> =
  Object.freeze({
    cobre: {
      rho20OhmMm2PorM: 0.0175,
      alpha20PorC: 0.00393,
      temperaturaReferenciaC: 20,
      toleranciaRhoPorcentaje: 0,
      fuente:
        'Valor práctico de obra documentado (0,0175 Ω·mm²/m a 20 °C; IEC 60228 recocido ≈ 0,01724)',
    },
    aluminio: {
      rho20OhmMm2PorM: 0.0282,
      alpha20PorC: 0.00403,
      temperaturaReferenciaC: 20,
      toleranciaRhoPorcentaje: 0,
      fuente: 'Valor práctico documentado para aluminio eléctrico (0,0282 Ω·mm²/m a 20 °C)',
    },
  });

/**
 * Sistema de alimentación del circuito analizado.
 */
export type SistemaElectrico = 'monofasico' | 'trifasico';

/**
 * Identificador canónico de un conductor individual seleccionable para mediciones de pares.
 */
export type IdConductor = 'L' | 'L1' | 'L2' | 'L3' | 'N' | 'PE';

/**
 * Par de conductores sobre el cual se mide resistencia de lazo con circuito desenergizado.
 */
export interface ParConductores {
  /** Primer conductor del par medido. */
  readonly a: IdConductor;
  /** Segundo conductor del par medido. */
  readonly b: IdConductor;
}

/**
 * Devuelve la etiqueta legible en español rioplatense de un conductor.
 * @param id Identificador del conductor.
 * @returns Nombre legible para mostrar en interfaz e informes.
 */
export function etiquetaConductor(id: IdConductor): string {
  switch (id) {
    case 'L':
      return 'Línea';
    case 'L1':
      return 'Línea 1';
    case 'L2':
      return 'Línea 2';
    case 'L3':
      return 'Línea 3';
    case 'N':
      return 'Neutro';
    case 'PE':
      return 'Tierra';
  }
}

/**
 * Devuelve el nombre natural de un par de conductores (por ejemplo «Línea y Neutro», «Línea 1 y Línea 2»).
 * @param par Par de conductores.
 * @returns Etiqueta legible del par medido.
 */
export function etiquetaParConductores(par: ParConductores): string {
  return `${etiquetaConductor(par.a)} y ${etiquetaConductor(par.b)}`;
}

/**
 * Devuelve la lista de conductores disponibles según si el circuito es monofásico o trifásico.
 * @param sistema Sistema eléctrico del circuito.
 * @returns Lista ordenada de identificadores de conductor.
 */
export function conductoresDisponibles(sistema: SistemaElectrico): readonly IdConductor[] {
  return sistema === 'monofasico' ? ['L', 'N', 'PE'] : ['L1', 'L2', 'L3', 'N', 'PE'];
}

/**
 * Devuelve todos los pares distintos posibles para un sistema eléctrico dado.
 * @param sistema Sistema eléctrico del circuito.
 * @returns Lista de pares seleccionables por el electricista.
 */
export function paresDisponibles(sistema: SistemaElectrico): readonly ParConductores[] {
  const conductores = conductoresDisponibles(sistema);
  const pares: ParConductores[] = [];
  for (let i = 0; i < conductores.length; i += 1) {
    for (let j = i + 1; j < conductores.length; j += 1) {
      const a = conductores[i];
      const b = conductores[j];
      if (a && b) {
        pares.push({ a, b });
      }
    }
  }
  return pares;
}

/**
 * Clasificación honesta en tres zonas: nunca concluye «está bien» ni «hay falla».
 */
export type ZonaInterpretacion = 'compatible' | 'no_concluyente' | 'claramente_fuera';

/**
 * Devuelve el rótulo oficial de cada zona de interpretación.
 * @param zona Zona de decisión.
 * @returns Texto exacto en español.
 */
export function etiquetaZonaInterpretacion(zona: ZonaInterpretacion): string {
  switch (zona) {
    case 'compatible':
      return 'Compatible con lo esperado';
    case 'no_concluyente':
      return 'No concluyente';
    case 'claramente_fuera':
      return 'Claramente fuera';
  }
}

/**
 * Hipótesis técnica acompañada obligatoriamente de la medición que la confirma o descarta.
 */
export interface HipotesisMedicion {
  /** Enunciado corto de la hipótesis física plausible. */
  readonly titulo: string;
  /** Explicación breve basada en la relación entre datos medidos y esperados. */
  readonly explicacion: string;
  /** Siguiente medición o verificación concreta en obra que la confirma o descarta. */
  readonly siguienteMedicion: string;
}

/**
 * Registro estructurado para el panel de transparencia (fórmula, valores y supuestos).
 */
export interface EntradaTransparencia {
  /** Título del paso de cálculo. */
  readonly titulo: string;
  /** Fórmula matemática empleada en texto legible. */
  readonly formula: string;
  /** Lista de magnitudes y valores efectivamente sustituidos. */
  readonly valoresUsados: readonly { readonly nombre: string; readonly valor: string }[];
  /** Supuestos explícitos aplicados en el paso. */
  readonly supuestos: readonly string[];
}

/**
 * Umbrales de decisión editables por el usuario con valores iniciales razonables de obra.
 */
export interface UmbralesDecision {
  /** Margen relativo adicional (%) al verificar inclusión en zona compatible. */
  readonly margenCompatibilidadPorcentaje: number;
  /** Margen absoluto mínimo (Ω) para no sobrerreaccionar ante resistencias muy bajas. */
  readonly margenCompatibilidadAbsolutoOhm: number;
  /** Deriva relativa (%) respecto al valor original que dispara aviso en un juego de puentes. */
  readonly derivaPuentePorcentaje: number;
  /** Deriva absoluta mínima (Ω) que dispara aviso en un juego de puentes. */
  readonly derivaPuenteAbsolutaOhm: number;
  /** Tolerancia relativa (%) para control de relación R_PE/R_F contra S_F/S_PE. */
  readonly toleranciaRelacionTierraFasePorcentaje: number;
  /** Tolerancia relativa (%) para simetría fase-neutro cuando tienen igual sección. */
  readonly toleranciaSimetriaFaseNeutroPorcentaje: number;
  /** Coeficiente de determinación R² mínimo considerado compatible con recorrido lineal. */
  readonly r2MinimoLinealidad: number;
  /** Umbral de salto residual (Ω) en linealidad para marcar un tramo sospechoso de empalme flojo. */
  readonly saltoResidualLinealidadOhm: number;
}

/**
 * Valores iniciales razonables para los umbrales de decisión editables.
 */
export const UMBRALES_DECISION_DEFECTO: UmbralesDecision = Object.freeze({
  margenCompatibilidadPorcentaje: 5,
  margenCompatibilidadAbsolutoOhm: 0.02,
  derivaPuentePorcentaje: 15,
  derivaPuenteAbsolutaOhm: 0.02,
  toleranciaRelacionTierraFasePorcentaje: 10,
  toleranciaSimetriaFaseNeutroPorcentaje: 8,
  r2MinimoLinealidad: 0.95,
  saltoResidualLinealidadOhm: 0.05,
});
