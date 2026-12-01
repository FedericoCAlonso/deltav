import { describe, expect, it } from 'vitest';
import {
  CONSTANTES_MATERIAL_DEFECTO,
  UMBRALES_DECISION_DEFECTO,
} from '../../src/model/core/tipos.js';
import {
  calcularCaidaIec60364,
  calcularConductividadRealIec,
  calcularResistividadRealIec,
  dimensionarSeccionIec60364,
  obtenerConductividadConservadora,
  TABLA_CONDUCTIVIDAD_IEC,
} from '../../src/model/modulos/caida-tension/norma-iec60364.js';
import { CaidaViewModel } from '../../src/viewmodel/caida-vm.js';

describe('Motor de cálculo IEC 60364-5-52 / Guía-Anexo-BT 2', () => {
  it('aplica exactamente la tabla de conductividades conservadoras (70 °C PVC y 90 °C XLPE/EPR)', () => {
    expect(obtenerConductividadConservadora('cobre', 'pvc_70')).toBe(48.47);
    expect(obtenerConductividadConservadora('cobre', 'xlpe_90')).toBe(45.49);
    expect(obtenerConductividadConservadora('aluminio', 'pvc_70')).toBe(29.67);
    expect(obtenerConductividadConservadora('aluminio', 'xlpe_90')).toBe(27.8);
    expect(TABLA_CONDUCTIVIDAD_IEC.cobre.ref20).toBe(58);
    expect(TABLA_CONDUCTIVIDAD_IEC.aluminio.ref20).toBe(35.71);
  });

  it('calcula el modelo completo R + jX para monofásico y trifásico con x = 0,08 Ω/km', () => {
    // Monofásico: 220 V, L = 40 m, I = 32 A, cos φ = 0,85, Cu PVC 70 °C (γ = 48,47), S = 10 mm², n = 1, x = 0,08
    const sinPhi = Math.sqrt(1 - 0.85 * 0.85);
    const mono = calcularCaidaIec60364({
      sistema: 'monofasico',
      tensionNominalV: 220,
      largoM: 40,
      corrienteA: 32,
      cosPhi: 0.85,
      conductividadMporOhmMm2: 48.47,
      seccionIndividualMm2: 10,
      conductoresPorFase: 1,
      reactanciaOhmPorKm: 0.08,
    });
    const esperadoRMono = (2 * 40 * 32 * 0.85) / (48.47 * 10);
    const esperadoXMono = 2 * 1e-3 * 0.08 * 40 * 32 * sinPhi;
    expect(mono.caidaResistivaV).toBeCloseTo(esperadoRMono, 6);
    expect(mono.caidaReactivaV).toBeCloseTo(esperadoXMono, 6);
    expect(mono.caidaTotalV).toBeCloseTo(esperadoRMono + esperadoXMono, 6);

    // Trifásico: 380 V, L = 120 m, I = 150 A, cos φ = 0,8, Al XLPE 90 °C (γ = 27,80), 2 × 95 mm², x = 0,08
    const sinPhiTri = Math.sqrt(1 - 0.8 * 0.8);
    const tri = calcularCaidaIec60364({
      sistema: 'trifasico',
      tensionNominalV: 380,
      largoM: 120,
      corrienteA: 150,
      cosPhi: 0.8,
      conductividadMporOhmMm2: 27.8,
      seccionIndividualMm2: 95,
      conductoresPorFase: 2,
      reactanciaOhmPorKm: 0.08,
    });
    const esperadoRTri = (Math.sqrt(3) * 120 * 150 * 0.8) / (27.8 * (2 * 95));
    const esperadoXTri = Math.sqrt(3) * 1e-3 * (0.08 / 2) * 120 * 150 * sinPhiTri;
    expect(tri.caidaResistivaV).toBeCloseTo(esperadoRTri, 6);
    expect(tri.caidaReactivaV).toBeCloseTo(esperadoXTri, 6);
    expect(tri.caidaTotalV).toBeCloseTo(esperadoRTri + esperadoXTri, 6);
  });

  it('aplica los casos simplificados (x = 0) en CC y por potencia P en mono/tri', () => {
    // CC por potencia: 48 V, P = 960 W (I = 20 A), L = 15 m, ΔU = 3 % (1,44 V), Cu PVC 70 °C
    const cc = dimensionarSeccionIec60364({
      sistema: 'continua',
      tensionNominalV: 48,
      material: 'cobre',
      aislamiento: 'pvc_70',
      largoM: 15,
      modoCarga: 'potencia',
      corrienteA: 0,
      potenciaW: 960,
      cosPhi: 0.8, // en CC se fuerza a 1
      caidaAdmisiblePorcentaje: 3,
    });
    expect(cc.cosPhiEfectivo).toBe(1);
    expect(cc.sinPhiEfectivo).toBe(0);
    expect(cc.reactanciaAplicadaOhmPorKm).toBe(0);
    expect(cc.corrienteEfectivaA).toBeCloseTo(20, 6);
    const sCcEsperada = (2 * 15 * 960) / (48.47 * (0.03 * 48) * 48);
    expect(cc.seccionTotalCalculadaMm2).toBeCloseTo(sCcEsperada, 5);
    expect(cc.seccionNormalizadaMm2).toBe(10);

    // Trifásico por potencia con x = 0 permitido (sección pequeña < 35 mm² Cu): S = (L · P) / (γ · ΔU · U)
    const triP = dimensionarSeccionIec60364({
      sistema: 'trifasico',
      tensionNominalV: 380,
      material: 'cobre',
      aislamiento: 'xlpe_90',
      largoM: 35,
      modoCarga: 'potencia',
      corrienteA: 0,
      potenciaW: 15000,
      cosPhi: 0.85,
      caidaAdmisiblePorcentaje: 3,
      despreciarReactanciaSiPermitido: true,
    });
    const deltaUAdm = 0.03 * 380;
    const sTriEsperada = (35 * 15000) / (45.49 * deltaUAdm * 380);
    expect(triP.usoModeloCompletoConReactancia).toBe(false);
    expect(triP.seccionTotalCalculadaMm2).toBeCloseTo(sTriEsperada, 5);
    expect(triP.seccionNormalizadaMm2).toBe(4);
  });

  it('fuerza obligatoriamente la reactancia cuando Cu ≥ 35 mm² o Al ≥ 70 mm² y advierte si cables van separados', () => {
    const cuGrande = dimensionarSeccionIec60364({
      sistema: 'trifasico',
      tensionNominalV: 380,
      material: 'cobre',
      aislamiento: 'xlpe_90',
      largoM: 120,
      modoCarga: 'corriente',
      corrienteA: 110,
      potenciaW: 0,
      cosPhi: 0.85,
      caidaAdmisiblePorcentaje: 3,
      despreciarReactanciaSiPermitido: true,
      conductoresSeparados: true,
    });
    expect(cuGrande.reactanciaForzadaPorSeccion).toBe(true);
    expect(cuGrande.usoModeloCompletoConReactancia).toBe(true);
    expect(cuGrande.reactanciaAplicadaOhmPorKm).toBe(0.08);
    expect(cuGrande.advertencias.some((a) => a.includes('Conductores separados'))).toBe(true);
    expect(
      cuGrande.advertencias.some((a) => a.includes('obligatoriamente el modelo completo')),
    ).toBe(true);
  });

  it('incrementa automáticamente conductores en paralelo (n) cuando el término reactivo o la sección máxima lo exige', () => {
    // Línea trifásica larga con alta corriente y cos φ = 0,8 -> con n = 1 el término reactivo supera ΔU admisible
    const lineaPesada = dimensionarSeccionIec60364({
      sistema: 'trifasico',
      tensionNominalV: 380,
      material: 'aluminio',
      aislamiento: 'xlpe_90',
      largoM: 250,
      modoCarga: 'corriente',
      corrienteA: 600,
      potenciaW: 0,
      cosPhi: 0.8,
      caidaAdmisiblePorcentaje: 3, // ΔU_adm = 11,4 V; con n=1, ΔU_X = √3·0,00008·250·600·0,6 = 12,47 V > 11,4 V!
    });
    expect(lineaPesada.conductoresPorFase).toBeGreaterThan(1);
    expect(lineaPesada.motivoIncrementoParalelo).not.toBeNull();
    expect(lineaPesada.verificacionFinal.caidaPorcentaje).toBeLessThanOrEqual(3.0001);
  });

  it('ejecuta la afinación térmica (Joule + UNE 20003 / UNE 21096) y detecta reducción de escalón comercial', () => {
    // Verificación de las fórmulas de resistividad y conductividad real
    const rhoCu70 = calcularResistividadRealIec('cobre', 70);
    expect(1 / rhoCu70).toBeCloseTo(48.47, 2);
    const rhoAl90 = calcularResistividadRealIec('aluminio', 90);
    expect(1 / rhoAl90).toBeCloseTo(27.8, 2);
    expect(calcularConductividadRealIec('cobre', 20)).toBeCloseTo(58, 4);

    // Caso de borde donde el cálculo conservador a 90 °C (γ = 45,49) supera apenas 16 mm² (elige 25 mm²),
    // pero con I = 35 A frente a I_máx = 90 A y θ₀ = 40 °C baja la temperatura real y cabe en 16 mm².
    const res = dimensionarSeccionIec60364({
      sistema: 'trifasico',
      tensionNominalV: 380,
      material: 'cobre',
      aislamiento: 'xlpe_90',
      largoM: 155,
      modoCarga: 'corriente',
      corrienteA: 35,
      potenciaW: 0,
      cosPhi: 0.9,
      caidaAdmisiblePorcentaje: 3,
      afinacionTermica: {
        temperaturaAmbienteC: 40,
        corrienteMaxAdmisibleA: 90,
      },
    });

    expect(res.seccionNormalizadaMm2).toBe(25);
    expect(res.afinacionTermica).not.toBeNull();
    expect(res.afinacionTermica?.superaIntensidadAdmisible).toBe(false);
    // θ = 40 + (90 - 40) * (35/90)^2 ≈ 47,56 °C
    expect(res.afinacionTermica?.temperaturaRealConductorC).toBeCloseTo(
      40 + 50 * (35 / 90) ** 2,
      3,
    );
    expect(res.afinacionTermica?.permiteReducirSeccion).toBe(true);
    expect(res.afinacionTermica?.seccionNormalizadaMm2).toBe(16);
    expect(res.afinacionTermica?.verificacionFinal.caidaPorcentaje).toBeLessThanOrEqual(3);
  });

  it('advierte en afinación térmica cuando I > I_máx y no permite bajar sección', () => {
    const sobrecarga = dimensionarSeccionIec60364({
      sistema: 'monofasico',
      tensionNominalV: 220,
      material: 'cobre',
      aislamiento: 'pvc_70',
      largoM: 20,
      modoCarga: 'corriente',
      corrienteA: 25,
      potenciaW: 0,
      cosPhi: 0.9,
      caidaAdmisiblePorcentaje: 3,
      afinacionTermica: {
        temperaturaAmbienteC: 40,
        corrienteMaxAdmisibleA: 21,
      },
    });
    expect(sobrecarga.afinacionTermica?.superaIntensidadAdmisible).toBe(true);
    expect(sobrecarga.afinacionTermica?.permiteReducirSeccion).toBe(false);
    expect(sobrecarga.advertencias.some((a) => a.includes('supera la intensidad máxima'))).toBe(
      true,
    );
  });

  it('CaidaViewModel soporta CC, ingreso por potencia y adopción en 1 toque de sección recomendada', () => {
    const vm = new CaidaViewModel(
      (m) => CONSTANTES_MATERIAL_DEFECTO[m],
      () => UMBRALES_DECISION_DEFECTO,
    );

    vm.cambiarSistema('continua');
    expect(vm.estado.obtener().sistema).toBe('continua');
    expect(vm.estado.obtener().tensionNominalV).toBe(24);
    expect(vm.estado.obtener().cosPhi).toBe(1);

    vm.cambiarSistema('trifasico');
    vm.actualizar({
      modoCarga: 'potencia',
      potenciaW: 25000,
      largoM: 80,
      aislamiento: 'xlpe_90',
      seccionMm2: 2.5,
    });
    const antes = vm.estado.obtener();
    expect(antes.resultado.seccionSeleccionadaCumpleAdmisible).toBe(false);
    expect(antes.resultado.dimensionamiento.seccionNormalizadaMm2).toBeGreaterThan(2.5);

    vm.aplicarSeccionRecomendada();
    const despues = vm.estado.obtener();
    expect(despues.seccionMm2).toBe(despues.resultado.dimensionamiento.seccionNormalizadaMm2);
    expect(despues.resultado.seccionSeleccionadaCumpleAdmisible).toBe(true);
  });
});
