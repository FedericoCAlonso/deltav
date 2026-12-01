import { describe, expect, it } from 'vitest';
import { CONSTANTES_MATERIAL_DEFECTO } from '../../src/model/core/tipos.js';
import {
  calcularCircuitoEsperado,
  crearParametrosCircuitoIniciales,
  resistenciaEsperadaPar,
  validarParametrosCircuito,
  type ParametrosCircuito,
} from '../../src/model/modulos/lazo-caida/circuito.js';

describe('Motor de circuito — caso de referencia y regímenes térmicos', () => {
  it('reproduce exactamente el caso de referencia: 2,5 mm² Cu, 30 m, 10 A, 220 V, ρ = 0,0175', () => {
    const params: ParametrosCircuito = {
      sistema: 'monofasico',
      tensionNominalV: 220,
      material: 'cobre',
      constantesMaterial: {
        ...CONSTANTES_MATERIAL_DEFECTO.cobre,
        rho20OhmMm2PorM: 0.0175,
      },
      seccionFaseMm2: 2.5,
      seccionNeutroMm2: 2.5,
      seccionTierraMm2: 2.5,
      largoMinM: 30,
      largoMaxM: 30,
      temperaturaMinC: 20,
      temperaturaMaxC: 20,
      corrienteA: 10,
      cosPhi: 1.0,
      toleranciaSeccionPorcentaje: 0,
    };

    const res = calcularCircuitoEsperado(params);

    // Resistencia individual por conductor = 0,0175 * 30 / 2,5 = 0,21 Ω
    expect(res.sinCorreccionTemperatura.porConductor.fase.min).toBeCloseTo(0.21, 6);
    expect(res.sinCorreccionTemperatura.porConductor.fase.max).toBeCloseTo(0.21, 6);
    // Resistencia de lazo = 0,42 Ω
    expect(res.sinCorreccionTemperatura.lazoFaseNeutroOhm.min).toBeCloseTo(0.42, 6);
    expect(res.sinCorreccionTemperatura.lazoFaseNeutroOhm.max).toBeCloseTo(0.42, 6);
    // Caída de tensión = 4,2 V (1,909... % ≈ 1,9 %)
    expect(res.sinCorreccionTemperatura.caidaTensionV.min).toBeCloseTo(4.2, 6);
    expect(res.sinCorreccionTemperatura.caidaTensionV.max).toBeCloseTo(4.2, 6);
    expect(res.sinCorreccionTemperatura.caidaTensionPorcentaje.min).toBeCloseTo(1.9091, 3);
    expect(res.tierraMenorQueActivos).toBe(false);
  });

  it('maneja secciones independientes de F, N y PE y avisa cuando tierra es menor que activos', () => {
    const base = crearParametrosCircuitoIniciales();
    const res = calcularCircuitoEsperado({
      ...base,
      seccionFaseMm2: 4,
      seccionNeutroMm2: 4,
      seccionTierraMm2: 2.5,
      largoMinM: 20,
      largoMaxM: 30,
      temperaturaMinC: 20,
      temperaturaMaxC: 40,
    });

    expect(res.tierraMenorQueActivos).toBe(true);
    expect(res.avisos.some((a) => a.includes('tierra') && a.includes('AEA 90364'))).toBe(true);
    // R_PE debe ser mayor que R_F por tener menor sección
    expect(res.conCorreccionTemperatura.porConductor.tierra.min).toBeGreaterThan(
      res.conCorreccionTemperatura.porConductor.fase.min,
    );
    // Con temperatura > 20 °C, la resistencia corregida máxima supera a la sin corrección
    expect(res.conCorreccionTemperatura.lazoFaseNeutroOhm.max).toBeGreaterThan(
      res.sinCorreccionTemperatura.lazoFaseNeutroOhm.max,
    );
  });

  it('calcula caída trifásica equilibrada con √3·I·R_F·cos(φ) y permite consultar cualquier par', () => {
    const base = crearParametrosCircuitoIniciales();
    const res = calcularCircuitoEsperado({
      ...base,
      sistema: 'trifasico',
      tensionNominalV: 380,
      seccionFaseMm2: 6,
      seccionNeutroMm2: 6,
      seccionTierraMm2: 6,
      largoMinM: 50,
      largoMaxM: 50,
      temperaturaMinC: 20,
      temperaturaMaxC: 20,
      corrienteA: 20,
      cosPhi: 0.9,
    });

    const rFase = (0.0175 * 50) / 6;
    const esperadoV = Math.sqrt(3) * 20 * rFase * 0.9;
    expect(res.sinCorreccionTemperatura.caidaTensionV.min).toBeCloseTo(esperadoV, 5);

    const parL1L2 = resistenciaEsperadaPar(res.sinCorreccionTemperatura, { a: 'L1', b: 'L2' });
    expect(parL1L2.min).toBeCloseTo(2 * rFase, 6);
  });

  it('rechaza parámetros inválidos (largo invertido, sección <= 0, cosPhi fuera de rango)', () => {
    const base = crearParametrosCircuitoIniciales();
    const errores = validarParametrosCircuito({
      ...base,
      seccionFaseMm2: 0,
      largoMinM: 40,
      largoMaxM: 20,
      cosPhi: 1.2,
    });
    expect(errores.length).toBeGreaterThanOrEqual(3);
    expect(() => calcularCircuitoEsperado({ ...base, largoMinM: 40, largoMaxM: 20 })).toThrow(
      RangeError,
    );
  });
});
