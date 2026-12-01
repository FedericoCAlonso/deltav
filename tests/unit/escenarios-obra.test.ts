import { describe, expect, it } from 'vitest';
import {
  CONSTANTES_MATERIAL_DEFECTO,
  UMBRALES_DECISION_DEFECTO,
} from '../../src/model/core/tipos.js';
import { evaluarEscenarioCaida } from '../../src/model/modulos/caida-tension/calculo-caida.js';
import {
  evaluarAislacionMegohmetro,
  evaluarFugaPinza,
} from '../../src/model/modulos/fuga-aislacion/calculo-fuga.js';

describe('Nuevos escenarios de obra: Caída con carga, Fuga con pinza y Megóhmetro', () => {
  it('calcula diseño rápido, sección superior sugerida y contrasta caída Tablero vs Boca y Misma boca', () => {
    const diseno = evaluarEscenarioCaida(
      {
        modo: 'calcular',
        sistema: 'monofasico',
        tensionNominalV: 220,
        material: 'cobre',
        constantesMaterial: CONSTANTES_MATERIAL_DEFECTO.cobre,
        seccionMm2: 2.5,
        largoM: 30,
        margenLargoM: 0,
        temperaturaC: 20,
        corrienteA: 10,
        cosPhi: 1,
      },
      UMBRALES_DECISION_DEFECTO,
    );
    expect(diseno.alternativaSeccionSuperior?.seccionSiguienteMm2).toBe(4);
    // En diseño normativo (PVC 70 °C, γ = 48,47) 4 mm² cae ≈ 3,09 V (siempre más conservador que a 20 °C)
    expect(diseno.alternativaSeccionSuperior?.caidaCentralV).toBeCloseTo(
      (2 * 30 * 10) / (48.47 * 4),
      2,
    );

    // Contraste con resistencia anómala: 10 V de caída con 10 A (1,0 Ω real vs ~0,42 Ω esperado)
    const contraste = evaluarEscenarioCaida(
      {
        modo: 'tablero_boca',
        sistema: 'monofasico',
        tensionNominalV: 220,
        material: 'cobre',
        constantesMaterial: CONSTANTES_MATERIAL_DEFECTO.cobre,
        seccionMm2: 2.5,
        largoM: 30,
        margenLargoM: 5,
        temperaturaC: 25,
        corrienteA: 10,
        cosPhi: 1,
        tensionOrigenV: 220,
        tensionExtremoV: 210,
      },
      UMBRALES_DECISION_DEFECTO,
    );
    expect(contraste.interpretacion?.zona).toBe('claramente_fuera');
    expect(contraste.resistenciaAparenteOhm?.min).toBeGreaterThan(0.8);

    // En modo misma_boca agrega hipótesis de alimentador aguas arriba
    const mismaBoca = evaluarEscenarioCaida(
      {
        modo: 'misma_boca',
        sistema: 'monofasico',
        tensionNominalV: 220,
        material: 'cobre',
        constantesMaterial: CONSTANTES_MATERIAL_DEFECTO.cobre,
        seccionMm2: 2.5,
        largoM: 30,
        margenLargoM: 5,
        temperaturaC: 25,
        corrienteA: 10,
        cosPhi: 1,
        tensionOrigenV: 220,
        tensionExtremoV: 209,
      },
      UMBRALES_DECISION_DEFECTO,
    );
    expect(mismaBoca.interpretacion?.hipotesis.some((h) => h.titulo.includes('aguas arriba'))).toBe(
      true,
    );
  });

  it('evalúa corriente diferencial con pinza frente a la rampa [0,5·IΔn; 1,0·IΔn]', () => {
    const ok = evaluarFugaPinza({
      sensibilidadMa: 30,
      modoPinza: 'directa',
      fugaDirectaMa: 3.5,
    });
    expect(ok.zona).toBe('compatible');

    const borde = evaluarFugaPinza({
      sensibilidadMa: 30,
      modoPinza: 'directa',
      fugaDirectaMa: 11,
    });
    expect(borde.zona).toBe('no_concluyente');

    const disparo = evaluarFugaPinza({
      sensibilidadMa: 30,
      modoPinza: 'directa',
      fugaDirectaMa: 21,
    });
    expect(disparo.zona).toBe('claramente_fuera');
    expect(disparo.hipotesis[0]?.siguienteMedicion).toContain('térmicas');
  });

  it('evalúa megóhmetro con fondo de escala (>200 MΩ) y diagnostica fuga N-PE', () => {
    const sano = evaluarAislacionMegohmetro({
      tensionEnsayoV: 500,
      lineaTierra: { valorMohm: 200, mayorQueEscala: true },
      neutroTierra: { valorMohm: 200, mayorQueEscala: true },
      lineaNeutro: null,
      referenciaMinimaMohm: 1,
      referenciaVerificadaUsuario: false,
    });
    expect(sano.zona).toBe('compatible');

    const fugaNeutro = evaluarAislacionMegohmetro({
      tensionEnsayoV: 500,
      lineaTierra: { valorMohm: 180, mayorQueEscala: false },
      neutroTierra: { valorMohm: 0.15, mayorQueEscala: false },
      lineaNeutro: null,
      referenciaMinimaMohm: 1,
      referenciaVerificadaUsuario: false,
    });
    expect(fugaNeutro.zona).toBe('claramente_fuera');
    expect(fugaNeutro.peorPar?.nombre).toBe('Neutro y Tierra');
    expect(fugaNeutro.hipotesis[0]?.titulo).toContain('Neutro y Tierra');
  });
});
