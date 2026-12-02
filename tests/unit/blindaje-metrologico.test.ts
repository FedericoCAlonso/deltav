import { describe, expect, it } from 'vitest';
import {
  CONSTANTES_MATERIAL_DEFECTO,
  UMBRALES_DECISION_DEFECTO,
} from '../../src/model/core/tipos.js';
import { evaluarEscenarioCaida } from '../../src/model/modulos/caida-tension/calculo-caida.js';
import { crearPerfilInstrumentoGenerico } from '../../src/model/modulos/lazo-caida/instrumento.js';
import {
  actualizarFilaTabla,
  cambiarVerificacionTabla,
  crearTablasNormativasIniciales,
} from '../../src/model/modulos/lazo-caida/tablas.js';
import { CaidaViewModel } from '../../src/viewmodel/caida-vm.js';
import { LazoSimpleViewModel } from '../../src/viewmodel/lazo-simple-vm.js';

describe('Etapa 1 — Blindaje metrológico: ΔV diferencial, deriva, inversión y linealidad R(x)', () => {
  it('separa caída aguas arriba (TS) del tramo en modo misma_boca usando ΔV_TS o Z_L-N(TS)', () => {
    // 30 m de 2,5 mm² Cu a 10 A, 25 °C -> tramo esperado ≈ 4,28 V.
    // Medimos 220 V sin carga y 212 V con carga (8 V totales porque caen 3,8 V en montante/TS).
    const sinDescuento = evaluarEscenarioCaida(
      {
        modo: 'misma_boca',
        sistema: 'monofasico',
        tensionNominalV: 220,
        material: 'cobre',
        constantesMaterial: CONSTANTES_MATERIAL_DEFECTO.cobre,
        seccionMm2: 2.5,
        largoM: 30,
        margenLargoM: 3,
        temperaturaC: 25,
        corrienteA: 10,
        cosPhi: 1,
        tensionOrigenV: 220,
        tensionExtremoV: 212,
      },
      UMBRALES_DECISION_DEFECTO,
    );
    expect(sinDescuento.metrologiaContraste?.incluyeCadenaAguasArriba).toBe(true);
    expect(sinDescuento.interpretacion?.zona).toBe('claramente_fuera');

    // Al descontar ΔV_TS = 3,8 V medido en el tablero, el tramo aislado cae 4,2 V -> compatible
    const conDeltaVTs = evaluarEscenarioCaida(
      {
        modo: 'misma_boca',
        sistema: 'monofasico',
        tensionNominalV: 220,
        material: 'cobre',
        constantesMaterial: CONSTANTES_MATERIAL_DEFECTO.cobre,
        seccionMm2: 2.5,
        largoM: 30,
        margenLargoM: 3,
        temperaturaC: 25,
        corrienteA: 10,
        cosPhi: 1,
        tensionOrigenV: 220,
        tensionExtremoV: 212,
        referenciaAguasArriba: { tipo: 'delta_v_ts', valor: 3.8 },
      },
      UMBRALES_DECISION_DEFECTO,
    );
    expect(conDeltaVTs.metrologiaContraste?.incluyeCadenaAguasArriba).toBe(false);
    expect(conDeltaVTs.metrologiaContraste?.caidaAguasArribaDescontadaV).toBeCloseTo(3.8, 3);
    expect(conDeltaVTs.interpretacion?.zona).toBe('compatible');

    // Equivalente ingresando Z_L-N(TS) = 0,38 Ω con medidor de lazo (0,38 Ω · 10 A = 3,8 V).
    // Al propagar la incertidumbre operativa IEC 61557-3 del lazo, con margen de ±5 m queda compatible.
    const conImpedanciaTs = evaluarEscenarioCaida(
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
        tensionExtremoV: 212,
        referenciaAguasArriba: { tipo: 'impedancia_ts', valor: 0.38 },
      },
      UMBRALES_DECISION_DEFECTO,
    );
    expect(conImpedanciaTs.metrologiaContraste?.caidaAguasArribaDescontadaV).toBeCloseTo(3.8, 3);
    expect(conImpedanciaTs.interpretacion?.zona).toBe('compatible');
  });

  it('detecta deriva de red (V₀ antes vs después) y nunca oculta inversión V_extremo > V_origen', () => {
    // Deriva de red de 2,0 V entre inicio y fin
    const conDeriva = evaluarEscenarioCaida(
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
        tensionExtremoV: 215.5,
        tensionOrigenDespuesV: 222,
      },
      UMBRALES_DECISION_DEFECTO,
    );
    expect(conDeriva.metrologiaContraste?.derivaRedV).toBeCloseTo(2, 3);
    expect(conDeriva.metrologiaContraste?.derivaRedSignificativa).toBe(true);
    expect(
      conDeriva.interpretacion?.hipotesis.some((h) => h.titulo.includes('Deriva de red')),
    ).toBe(true);

    // Inversión de tensión: V_extremo > V_origen -> NO se recorta a 0 V, da no_concluyente con hipótesis
    const invertida = evaluarEscenarioCaida(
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
        cosPhi: 0.85,
        tensionOrigenV: 220,
        tensionExtremoV: 221.5,
      },
      UMBRALES_DECISION_DEFECTO,
    );
    expect(invertida.metrologiaContraste?.inversionTensionDetectada).toBe(true);
    expect(invertida.metrologiaContraste?.deltaVBrutaV).toBeCloseTo(-1.5, 3);
    expect(invertida.metrologiaContraste?.etiquetaImpedanciaAparente).toContain('Z_ef');
    expect(invertida.interpretacion?.zona).toBe('no_concluyente');
    expect(
      invertida.interpretacion?.hipotesis.some((h) =>
        h.titulo.includes('Desplazamiento de neutro'),
      ),
    ).toBe(true);
  });

  it('conecta presets editables de la tabla AEA «limites-caida-tension» a CaidaViewModel', () => {
    const tablas = crearTablasNormativasIniciales();
    const tablaLimites = tablas.find((t) => t.id === 'limites-caida-tension');
    expect(tablaLimites).toBeDefined();
    if (!tablaLimites) return;
    let tablaActual = actualizarFilaTabla(
      tablaLimites,
      'iluminacion',
      3,
      'AEA 90364-7-770',
      '2026-12-02T10:00:00.000Z',
    );
    tablaActual = cambiarVerificacionTabla(
      tablaActual,
      'verificado_usuario',
      'AEA 90364-7-770 edición vigente',
      '2026-12-02T10:01:00.000Z',
    );

    const vm = new CaidaViewModel(
      (m) => CONSTANTES_MATERIAL_DEFECTO[m],
      () => UMBRALES_DECISION_DEFECTO,
      () => tablaActual,
    );
    const presets = vm.estado.obtener().presetsCaidaAea;
    expect(presets).toHaveLength(1);
    expect(presets[0]?.porcentaje).toBe(3);
    expect(presets[0]?.estadoTabla).toBe('verificado_usuario');
  });

  it('expone linealidad multipunto R(x), simetría F–N y largo estimado en LazoSimpleViewModel', () => {
    const vm = new LazoSimpleViewModel(
      (m) => CONSTANTES_MATERIAL_DEFECTO[m],
      () => crearPerfilInstrumentoGenerico(),
      () => [],
      () => UMBRALES_DECISION_DEFECTO,
    );

    // 1. Linealidad con salto anómalo en Boca 2 (20 m) sobre 2,5 mm² Cu (pendiente ≈ 0,0143 Ω/m)
    vm.agregarPuntoLinealidad(10, 0.145, 'Boca 1');
    vm.agregarPuntoLinealidad(20, 0.62, 'Boca 2'); // salto por empalme flojo
    vm.agregarPuntoLinealidad(30, 0.435, 'Boca 3');

    const estLin = vm.estado.obtener();
    expect(estLin.linealidad).not.toBeNull();
    expect(estLin.linealidad?.zona).toBe('claramente_fuera');
    expect(
      estLin.linealidad?.puntosEvaluados.some((p) => p.etiqueta === 'Boca 2' && p.saltoSospechoso),
    ).toBe(true);

    // 2. Despeje de 3 pares expone simetría Fase-Neutro y estimación de largo real
    vm.actualizar({
      largoM: 30,
      lecturaLN: 0.43,
      lecturaLPE: 0.43,
      lecturaNPE: 0.43,
    });
    const estDespeje = vm.estado.obtener();
    expect(estDespeje.simetriaFaseNeutro).not.toBeNull();
    expect(estDespeje.estimacionLargo).not.toBeNull();
    expect(estDespeje.estimacionLargo?.faseYNeutroConsistentes).toBe(true);
  });
});
