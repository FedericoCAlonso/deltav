import { describe, expect, it } from 'vitest';
import {
  despejarTriadaConductores,
  procesarMedicionPar,
} from '../../src/model/modulos/lazo-caida/despeje.js';
import {
  calcularIncertidumbreInstrumento,
  crearPerfilInstrumentoGenerico,
} from '../../src/model/modulos/lazo-caida/instrumento.js';
import { crearJuegosPuentesIniciales } from '../../src/model/modulos/lazo-caida/puentes.js';

describe('Despeje con tres pares y propagación de incertidumbre', () => {
  const perfil2H = crearPerfilInstrumentoGenerico();
  const [puente1, puente2, puente3] = crearJuegosPuentesIniciales();

  it('despeja exactamente R_L, R_N y R_PE descontando los puentes calibrados', () => {
    // Valores reales simulados: R_L = 0,21 Ω, R_N = 0,22 Ω, R_PE = 0,35 Ω
    // Con sus respectivos puentes sumados en la lectura bruta
    const rL = 0.21;
    const rN = 0.22;
    const rPE = 0.35;

    const pLN = procesarMedicionPar(
      {
        par: { a: 'L', b: 'N' },
        lecturasOhm: [
          rL + rN + (puente1?.resistenciaActualOhm ?? 0),
          rL + rN + (puente1?.resistenciaActualOhm ?? 0) + 0.002,
          rL + rN + (puente1?.resistenciaActualOhm ?? 0) - 0.002,
        ],
        puente: puente1 ?? null,
      },
      perfil2H,
    );

    const pLPE = procesarMedicionPar(
      {
        par: { a: 'L', b: 'PE' },
        lecturasOhm: [
          rL + rPE + (puente2?.resistenciaActualOhm ?? 0),
          rL + rPE + (puente2?.resistenciaActualOhm ?? 0),
          rL + rPE + (puente2?.resistenciaActualOhm ?? 0),
        ],
        puente: puente2 ?? null,
      },
      perfil2H,
    );

    const pNPE = procesarMedicionPar(
      {
        par: { a: 'N', b: 'PE' },
        lecturasOhm: [
          rN + rPE + (puente3?.resistenciaActualOhm ?? 0),
          rN + rPE + (puente3?.resistenciaActualOhm ?? 0),
          rN + rPE + (puente3?.resistenciaActualOhm ?? 0),
        ],
        puente: puente3 ?? null,
      },
      perfil2H,
    );

    const despeje = despejarTriadaConductores(pLN, pLPE, pNPE);
    expect(despeje.porConductor.L?.valorCentralOhm).toBeCloseTo(rL, 4);
    expect(despeje.porConductor.N?.valorCentralOhm).toBeCloseTo(rN, 4);
    expect(despeje.porConductor.PE?.valorCentralOhm).toBeCloseTo(rPE, 4);

    // La incertidumbre propagada debe ser positiva y acotada
    expect(despeje.porConductor.L?.uCombinadaOhm).toBeGreaterThan(0);
    expect(despeje.porConductor.L?.incluyeNoPositivos).toBe(false);
  });

  it('funciona también para cualquier tríada trifásica (por ejemplo L1, L2 y Tierra)', () => {
    const p12 = procesarMedicionPar(
      { par: { a: 'L1', b: 'L2' }, lecturasOhm: [0.3, 0.3, 0.3], puente: null },
      perfil2H,
    );
    const p1PE = procesarMedicionPar(
      { par: { a: 'L1', b: 'PE' }, lecturasOhm: [0.4, 0.4, 0.4], puente: null },
      perfil2H,
    );
    const p2PE = procesarMedicionPar(
      { par: { a: 'L2', b: 'PE' }, lecturasOhm: [0.42, 0.42, 0.42], puente: null },
      perfil2H,
    );

    const despeje = despejarTriadaConductores(p12, p1PE, p2PE);
    expect(despeje.porConductor.L1?.valorCentralOhm).toBeCloseTo(0.14, 5);
    expect(despeje.porConductor.L2?.valorCentralOhm).toBeCloseTo(0.16, 5);
    expect(despeje.porConductor.PE?.valorCentralOhm).toBeCloseTo(0.26, 5);
  });

  it('advierte cuando solo hay 1 lectura o cuando el intervalo despejado cruza cero', () => {
    const pLN = procesarMedicionPar(
      { par: { a: 'L', b: 'N' }, lecturasOhm: [0.04], puente: null },
      perfil2H,
    );
    expect(pLN.avisos.some((a) => a.includes('Repetir al menos 3 veces'))).toBe(true);

    const pLPE = procesarMedicionPar(
      { par: { a: 'L', b: 'PE' }, lecturasOhm: [0.05], puente: null },
      perfil2H,
    );
    const pNPE = procesarMedicionPar(
      { par: { a: 'N', b: 'PE' }, lecturasOhm: [0.08], puente: null },
      perfil2H,
    );
    const despeje = despejarTriadaConductores(pLN, pLPE, pNPE);
    expect(despeje.porConductor.L?.incluyeNoPositivos).toBe(true);
    expect(despeje.avisos.some((a) => a.includes('≤ 0 Ω'))).toBe(true);
  });

  it('compara incertidumbre de instrumento 2 hilos vs 4 hilos (4 hilos elimina deriva de cero)', () => {
    const u2H = calcularIncertidumbreInstrumento(0.42, perfil2H);
    const u4H = calcularIncertidumbreInstrumento(0.42, {
      ...perfil2H,
      tipoConexion: '4_hilos',
    });
    expect(u2H.uCeroOhm).toBeGreaterThan(0);
    expect(u4H.uCeroOhm).toBe(0);
    expect(u4H.uCombinadaOhm).toBeLessThan(u2H.uCombinadaOhm);
  });

  it('rechaza tres pares que no forman un triángulo válido de 3 conductores', () => {
    const p1 = procesarMedicionPar(
      { par: { a: 'L1', b: 'L2' }, lecturasOhm: [0.3, 0.3, 0.3], puente: null },
      perfil2H,
    );
    const p2 = procesarMedicionPar(
      { par: { a: 'L1', b: 'L3' }, lecturasOhm: [0.3, 0.3, 0.3], puente: null },
      perfil2H,
    );
    const p3 = procesarMedicionPar(
      { par: { a: 'N', b: 'PE' }, lecturasOhm: [0.4, 0.4, 0.4], puente: null },
      perfil2H,
    );
    expect(() => despejarTriadaConductores(p1, p2, p3)).toThrow(RangeError);
  });
});
