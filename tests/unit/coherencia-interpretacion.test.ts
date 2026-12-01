import { describe, expect, it } from 'vitest';
import { crearIntervalo, intervaloSimetrico } from '../../src/model/core/intervalo.js';
import { UMBRALES_DECISION_DEFECTO } from '../../src/model/core/tipos.js';
import { crearParametrosCircuitoIniciales } from '../../src/model/modulos/lazo-caida/circuito.js';
import {
  analizarLinealidadRecorrido,
  estimarLargoDesdeConductores,
  evaluarRelacionTierraFase,
  evaluarSimetriaFaseNeutro,
  pendienteEsperadaLazoOhmPorM,
  type PuntoRecorrido,
} from '../../src/model/modulos/lazo-caida/coherencia.js';
import { evaluarCompatibilidad } from '../../src/model/modulos/lazo-caida/interpretacion.js';

describe('Interpretación honesta en tres zonas y controles de coherencia', () => {
  it('clasifica correctamente las 3 zonas y nunca usa frases prohibidas', () => {
    const esperado = crearIntervalo(0.38, 0.46);

    const compatible = evaluarCompatibilidad(
      crearIntervalo(0.4, 0.44),
      esperado,
      UMBRALES_DECISION_DEFECTO,
      { nombreMagnitud: 'Lazo L-N', unidad: 'Ω', esResistencia: true },
    );
    expect(compatible.zona).toBe('compatible');

    const noConcluyente = evaluarCompatibilidad(
      crearIntervalo(0.43, 0.56),
      esperado,
      UMBRALES_DECISION_DEFECTO,
      {
        nombreMagnitud: 'Lazo L-N',
        unidad: 'Ω',
        esResistencia: true,
        fuenteDominante: 'repetibilidad_contactos',
      },
    );
    expect(noConcluyente.zona).toBe('no_concluyente');
    expect(noConcluyente.sugerenciaMejora).toContain('repetir al menos 5');

    const fuera = evaluarCompatibilidad(
      crearIntervalo(0.75, 0.85),
      esperado,
      UMBRALES_DECISION_DEFECTO,
      { nombreMagnitud: 'Lazo L-N', unidad: 'Ω', esResistencia: true },
    );
    expect(fuera.zona).toBe('claramente_fuera');
    expect(fuera.hipotesis.length).toBeGreaterThanOrEqual(2);

    // Verifica reglas de honestidad: nunca "el circuito está bien" ni "hay una falla",
    // y toda hipótesis trae siguienteMedicion no vacía.
    for (const r of [compatible, noConcluyente, fuera]) {
      const texto =
        `${r.resumen} ${r.hipotesis.map((h) => `${h.titulo} ${h.explicacion}`).join(' ')}`.toLowerCase();
      expect(texto).not.toContain('el circuito está bien');
      expect(texto).not.toContain('hay una falla');
      for (const h of r.hipotesis) {
        expect(h.siguienteMedicion.trim().length).toBeGreaterThan(15);
      }
    }
  });

  it('controla relación R_PE/R_F contra S_F/S_PE independientemente del largo', () => {
    // S_F = 4 mm², S_PE = 2,5 mm² => S_F/S_PE = 1,6
    const rF = intervaloSimetrico(0.15, 0.005);
    const rPE = intervaloSimetrico(0.24, 0.008); // 0,24 / 0,15 = 1,6
    const res = evaluarRelacionTierraFase(rPE, rF, 4, 2.5, UMBRALES_DECISION_DEFECTO);
    expect(res.interpretacion.zona).toBe('compatible');
  });

  it('detecta asimetría fase-neutro cuando tienen igual sección', () => {
    const rF = intervaloSimetrico(0.21, 0.01);
    const rN = intervaloSimetrico(0.36, 0.01); // Neutro mucho más resistivo
    const res = evaluarSimetriaFaseNeutro(rF, rN, 2.5, 2.5, UMBRALES_DECISION_DEFECTO);
    expect(res.igualSeccion).toBe(true);
    expect(res.interpretacion.zona).toBe('claramente_fuera');
  });

  it('estima el largo real a partir de R_F y R_N y compara contra el rango declarado', () => {
    const params = {
      ...crearParametrosCircuitoIniciales(),
      largoMinM: 25,
      largoMaxM: 35,
      temperaturaMinC: 20,
      temperaturaMaxC: 20,
      seccionFaseMm2: 2.5,
      seccionNeutroMm2: 2.5,
    };
    // Para L = 30 m en 2,5 mm² Cu a 20 °C => R = 0,21 Ω
    const est = estimarLargoDesdeConductores(
      intervaloSimetrico(0.21, 0.005),
      intervaloSimetrico(0.212, 0.005),
      params,
      UMBRALES_DECISION_DEFECTO,
    );
    expect(est.faseYNeutroConsistentes).toBe(true);
    expect(est.interpretacion.zona).toBe('compatible');
    expect(est.largoCombinadoM.min).toBeGreaterThan(28);
    expect(est.largoCombinadoM.max).toBeLessThan(32);
  });

  it('evalúa linealidad en modo incremental y detecta un salto localizado (empalme flojo)', () => {
    const params = {
      ...crearParametrosCircuitoIniciales(),
      temperaturaMinC: 20,
      temperaturaMaxC: 20,
    };
    // Pendiente de lazo 2,5 mm² Cu = 2 * 0,0175 / 2,5 = 0,014 Ω/m
    const pendEsp = pendienteEsperadaLazoOhmPorM(params, 2.5, 2.5);

    const puntosLimpios: PuntoRecorrido[] = [
      {
        id: 'p1',
        etiqueta: 'Boca 1',
        modoDistancia: 'incremental',
        distanciaMinM: 10,
        distanciaMaxM: 10,
        resistenciaOhm: 0.14,
        incertidumbreOhm: 0.015,
      },
      {
        id: 'p2',
        etiqueta: 'Boca 2',
        modoDistancia: 'incremental',
        distanciaMinM: 10,
        distanciaMaxM: 10,
        resistenciaOhm: 0.28,
        incertidumbreOhm: 0.015,
      },
      {
        id: 'p3',
        etiqueta: 'Boca 3',
        modoDistancia: 'incremental',
        distanciaMinM: 10,
        distanciaMaxM: 10,
        resistenciaOhm: 0.42,
        incertidumbreOhm: 0.015,
      },
    ];
    const linOk = analizarLinealidadRecorrido(puntosLimpios, pendEsp, UMBRALES_DECISION_DEFECTO);
    expect(linOk.zona).toBe('compatible');
    expect(linOk.puntosEvaluados[2]?.distanciaAcumuladaM.max).toBeCloseTo(30, 5);
    expect(linOk.r2).toBeCloseTo(1, 4);

    // Ahora agregamos un salto de +0,25 Ω entre Boca 2 y Boca 3
    const puntosConSalto: PuntoRecorrido[] = [
      {
        id: 'p1',
        etiqueta: 'Boca 1',
        modoDistancia: 'acumulada',
        distanciaMinM: 10,
        distanciaMaxM: 10,
        resistenciaOhm: 0.14,
        incertidumbreOhm: 0.015,
      },
      {
        id: 'p2',
        etiqueta: 'Boca 2',
        modoDistancia: 'acumulada',
        distanciaMinM: 20,
        distanciaMaxM: 20,
        resistenciaOhm: 0.28,
        incertidumbreOhm: 0.015,
      },
      {
        id: 'p3',
        etiqueta: 'Boca 3',
        modoDistancia: 'acumulada',
        distanciaMinM: 30,
        distanciaMaxM: 30,
        resistenciaOhm: 0.67,
        incertidumbreOhm: 0.015,
      },
      {
        id: 'p4',
        etiqueta: 'Boca 4',
        modoDistancia: 'acumulada',
        distanciaMinM: 40,
        distanciaMaxM: 40,
        resistenciaOhm: 0.81,
        incertidumbreOhm: 0.015,
      },
    ];
    const linSalto = analizarLinealidadRecorrido(
      puntosConSalto,
      pendEsp,
      UMBRALES_DECISION_DEFECTO,
    );
    expect(linSalto.zona).toBe('claramente_fuera');
    expect(linSalto.puntosEvaluados.some((p) => p.saltoSospechoso)).toBe(true);
  });
});
