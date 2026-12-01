import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  contieneValor,
  crearIntervalo,
  dividirIntervalos,
  multiplicarIntervalos,
  restarIntervalos,
  sumarIntervalos,
} from '../../src/model/core/intervalo.js';
import { UMBRALES_DECISION_DEFECTO } from '../../src/model/core/tipos.js';
import {
  calcularCircuitoEsperado,
  crearParametrosCircuitoIniciales,
} from '../../src/model/modulos/lazo-caida/circuito.js';
import { evaluarRelacionTierraFase } from '../../src/model/modulos/lazo-caida/coherencia.js';
import {
  despejarTriadaConductores,
  procesarMedicionPar,
} from '../../src/model/modulos/lazo-caida/despeje.js';
import { crearPerfilInstrumentoGenerico } from '../../src/model/modulos/lazo-caida/instrumento.js';

describe('Pruebas de propiedades (fast-check) del motor de cálculo', () => {
  it('propiedad de inclusión de aritmética de intervalos para +, -, *, /', () => {
    const arbIntervaloPos = fc
      .tuple(
        fc.double({ min: 0.1, max: 50, noNaN: true }),
        fc.double({ min: 0.1, max: 50, noNaN: true }),
      )
      .map(([a, b]) => crearIntervalo(a, b));

    fc.assert(
      fc.property(
        arbIntervaloPos,
        arbIntervaloPos,
        fc.double({ min: 0, max: 1, noNaN: true }),
        fc.double({ min: 0, max: 1, noNaN: true }),
        (A, B, tA, tB) => {
          const x = A.min + (A.max - A.min) * tA;
          const y = B.min + (B.max - B.min) * tB;
          const eps = 1e-9;

          const s = sumarIntervalos(A, B);
          const r = restarIntervalos(A, B);
          const m = multiplicarIntervalos(A, B);
          const d = dividirIntervalos(A, B);

          expect(contieneValor(crearIntervalo(s.min - eps, s.max + eps), x + y)).toBe(true);
          expect(contieneValor(crearIntervalo(r.min - eps, r.max + eps), x - y)).toBe(true);
          expect(contieneValor(crearIntervalo(m.min - eps, m.max + eps), x * y)).toBe(true);
          expect(contieneValor(crearIntervalo(d.min - eps, d.max + eps), x / y)).toBe(true);
        },
      ),
      { numRuns: 150 },
    );
  });

  it('el despeje de tres pares recupera exactamente R_L, R_N y R_PE para cualesquiera resistencias positivas', () => {
    const perfil = crearPerfilInstrumentoGenerico();
    fc.assert(
      fc.property(
        fc.double({ min: 0.05, max: 5, noNaN: true }),
        fc.double({ min: 0.05, max: 5, noNaN: true }),
        fc.double({ min: 0.05, max: 5, noNaN: true }),
        (rL, rN, rPE) => {
          const pLN = procesarMedicionPar(
            { par: { a: 'L', b: 'N' }, lecturasOhm: [rL + rN, rL + rN, rL + rN], puente: null },
            perfil,
          );
          const pLPE = procesarMedicionPar(
            { par: { a: 'L', b: 'PE' }, lecturasOhm: [rL + rPE, rL + rPE, rL + rPE], puente: null },
            perfil,
          );
          const pNPE = procesarMedicionPar(
            { par: { a: 'N', b: 'PE' }, lecturasOhm: [rN + rPE, rN + rPE, rN + rPE], puente: null },
            perfil,
          );

          const despeje = despejarTriadaConductores(pLN, pLPE, pNPE);
          expect(despeje.porConductor.L?.valorCentralOhm).toBeCloseTo(rL, 8);
          expect(despeje.porConductor.N?.valorCentralOhm).toBeCloseTo(rN, 8);
          expect(despeje.porConductor.PE?.valorCentralOhm).toBeCloseTo(rPE, 8);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('la resistencia esperada es monótona creciente en largo y temperatura, y decreciente en sección', () => {
    const base = crearParametrosCircuitoIniciales();
    fc.assert(
      fc.property(
        fc.double({ min: 5, max: 60, noNaN: true }),
        fc.double({ min: 1, max: 40, noNaN: true }),
        fc.double({ min: 0, max: 35, noNaN: true }),
        fc.double({ min: 1, max: 25, noNaN: true }),
        (largo, deltaLargo, temp, deltaTemp) => {
          const r1 = calcularCircuitoEsperado({
            ...base,
            largoMinM: largo,
            largoMaxM: largo,
            temperaturaMinC: temp,
            temperaturaMaxC: temp,
          });
          const rMasLargo = calcularCircuitoEsperado({
            ...base,
            largoMinM: largo + deltaLargo,
            largoMaxM: largo + deltaLargo,
            temperaturaMinC: temp,
            temperaturaMaxC: temp,
          });
          const rMasCaliente = calcularCircuitoEsperado({
            ...base,
            largoMinM: largo,
            largoMaxM: largo,
            temperaturaMinC: temp + deltaTemp,
            temperaturaMaxC: temp + deltaTemp,
          });
          const rMasSeccion = calcularCircuitoEsperado({
            ...base,
            seccionFaseMm2: base.seccionFaseMm2 * 2,
            largoMinM: largo,
            largoMaxM: largo,
            temperaturaMinC: temp,
            temperaturaMaxC: temp,
          });

          expect(rMasLargo.conCorreccionTemperatura.porConductor.fase.min).toBeGreaterThan(
            r1.conCorreccionTemperatura.porConductor.fase.min,
          );
          expect(rMasCaliente.conCorreccionTemperatura.porConductor.fase.min).toBeGreaterThan(
            r1.conCorreccionTemperatura.porConductor.fase.min,
          );
          expect(rMasSeccion.conCorreccionTemperatura.porConductor.fase.min).toBeLessThan(
            r1.conCorreccionTemperatura.porConductor.fase.min,
          );
        },
      ),
      { numRuns: 80 },
    );
  });

  it('la relación teórica R_PE/R_F es invariante frente al largo L y la temperatura T', () => {
    const base = crearParametrosCircuitoIniciales();
    fc.assert(
      fc.property(
        fc.double({ min: 5, max: 120, noNaN: true }),
        fc.double({ min: 5, max: 55, noNaN: true }),
        fc.constantFrom(1.5, 2.5, 4, 6, 10),
        fc.constantFrom(1.5, 2.5, 4, 6),
        (largo, temp, sF, sPE) => {
          const calc = calcularCircuitoEsperado({
            ...base,
            seccionFaseMm2: sF,
            seccionTierraMm2: sPE,
            largoMinM: largo,
            largoMaxM: largo,
            temperaturaMinC: temp,
            temperaturaMaxC: temp,
          });
          const rel = evaluarRelacionTierraFase(
            calc.conCorreccionTemperatura.porConductor.tierra,
            calc.conCorreccionTemperatura.porConductor.fase,
            sF,
            sPE,
            UMBRALES_DECISION_DEFECTO,
          );
          expect(rel.relacionMedida?.min).toBeCloseTo(sF / sPE, 8);
          expect(rel.interpretacion.zona).toBe('compatible');
        },
      ),
      { numRuns: 80 },
    );
  });
});
