import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { AlmacenamientoIndexedDb } from '../../src/infrastructure/db/repositorios-idb.js';
import {
  calcularFactorAgrupamientoKa,
  calcularFactorSueloKs,
  calcularFactorTemperaturaKt,
  obtenerAmpacidadBaseIec60364,
} from '../../src/model/modulos/tablero-protecciones/ampacidad-iec60364.js';
import {
  evaluarBalanceTrifasicoYNeutro,
  evaluarCoordinacionCableItm,
  evaluarTermografiaBornera,
} from '../../src/model/modulos/tablero-protecciones/calculo-tablero.js';
import { AppViewModel } from '../../src/viewmodel/app-vm.js';

describe('Etapa 4 — Tablero e I_z: Coordinación ITM/Corto, Balance/kVAr, Térmica y Puentes', () => {
  it('verifica ampacidad corregida I_z, coordinación I_b ≤ I_n ≤ I_z, disparo magnético B/C/D y adiabático', () => {
    const ok = evaluarCoordinacionCableItm({
      material: 'cobre',
      aislamiento: 'pvc_70',
      seccionMm2: 2.5,
      conductoresPorFase: 1,
      corrienteProyectoIbA: 12,
      ampacidadBaseIz0A: 21,
      iz0VerificadaUsuario: true,
      factorTemperaturaKt: 1,
      factorAgrupamientoKa: 1,
      calibreItmInA: 16,
      curvaItm: 'C',
      tensionFaseV: 220,
      zLazoFinLineaOhm: 0.7,
    });
    expect(ok.corrienteAdmisibleIzA).toBeCloseTo(21, 3);
    expect(ok.cumpleIbMenorIgualIn).toBe(true);
    expect(ok.cumpleInMenorIgualIz).toBe(true);
    expect(ok.corrienteDisparoMagneticoIaA).toBe(160);
    expect(ok.zLazoMaxTeoricaOhm).toBeCloseTo((0.95 * 220) / 160, 4);
    expect(ok.cumpleDisparoMagnetico).toBe(true);
    expect(ok.zona).toBe('compatible');

    // Al aplicar factor de agrupamiento k_a = 0,7 -> I_z = 14,7 A < I_n = 16 A -> falla térmica
    const agrupado = evaluarCoordinacionCableItm({
      material: 'cobre',
      aislamiento: 'pvc_70',
      seccionMm2: 2.5,
      conductoresPorFase: 1,
      corrienteProyectoIbA: 12,
      ampacidadBaseIz0A: 21,
      iz0VerificadaUsuario: true,
      factorTemperaturaKt: 1,
      factorAgrupamientoKa: 0.7,
      calibreItmInA: 16,
      curvaItm: 'C',
      tensionFaseV: 220,
      zLazoFinLineaOhm: null,
    });
    expect(agrupado.cumpleInMenorIgualIz).toBe(false);
    expect(agrupado.zona).toBe('claramente_fuera');

    // Z_s alta al final de tramo largo (1,8 Ω con 16 A curva C -> I_k ≈ 116 A < 160 A) -> no dispara magnético
    const largoCorto = evaluarCoordinacionCableItm({
      material: 'cobre',
      aislamiento: 'pvc_70',
      seccionMm2: 2.5,
      conductoresPorFase: 1,
      corrienteProyectoIbA: 10,
      ampacidadBaseIz0A: 21,
      iz0VerificadaUsuario: true,
      factorTemperaturaKt: 1,
      factorAgrupamientoKa: 1,
      calibreItmInA: 16,
      curvaItm: 'C',
      tensionFaseV: 220,
      zLazoFinLineaOhm: 1.8,
    });
    expect(largoCorto.cumpleDisparoMagnetico).toBe(false);
    expect(largoCorto.zona).toBe('claramente_fuera');
    expect(largoCorto.hipotesis.some((h) => h.siguienteMedicion.includes('curva B'))).toBe(true);
  });

  it('calcula balance trifásico, compensación kVAr y detecta 3º armónico o retorno en neutro', () => {
    const equilibrado = evaluarBalanceTrifasicoYNeutro({
      iL1A: 20,
      iL2A: 20,
      iL3A: 20,
      iNeutroMedidaA: 0.5,
      tensionLineaV: 380,
      cosPhiActual: 0.8,
      cosPhiObjetivo: 0.95,
    });
    expect(equilibrado.porcentajeDesequilibrio).toBeCloseTo(0, 3);
    expect(equilibrado.iNeutroTeorica50HzA).toBeCloseTo(0, 3);
    expect(equilibrado.alertaArmonicosNeutro).toBe(false);
    expect(equilibrado.zona).toBe('compatible');
    const pEsperadaKw = (Math.sqrt(3) * 380 * 20 * 0.8) / 1000;
    const qcEsperada = pEsperadaKw * (Math.tan(Math.acos(0.8)) - Math.tan(Math.acos(0.95)));
    expect(equilibrado.potenciaCapacitivaKvar).toBeCloseTo(qcEsperada, 3);

    // Exceso de corriente en neutro (18 A cuando las 3 fases están equilibradas -> 3º armónico / retorno)
    const armonicos = evaluarBalanceTrifasicoYNeutro({
      iL1A: 20,
      iL2A: 20,
      iL3A: 20,
      iNeutroMedidaA: 18,
      tensionLineaV: 380,
      cosPhiActual: 0.85,
      cosPhiObjetivo: 0.95,
    });
    expect(armonicos.alertaArmonicosNeutro).toBe(true);
    expect(armonicos.zona).toBe('claramente_fuera');
    expect(armonicos.hipotesis.some((h) => h.explicacion.includes('3º armónico'))).toBe(true);
  });

  it('discrimina borne flojo vs sobrecarga en diagnóstico termográfico ΔT', () => {
    const borneFlojo = evaluarTermografiaBornera({
      tempCalienteC: 68,
      tempReferenciaSanaC: 38,
      tempAmbienteC: 25,
      corrienteMedidaA: 8,
      corrienteReferenciaA: 16,
    });
    expect(borneFlojo.deltaTFasesC).toBe(30);
    expect(borneFlojo.diagnosticoProbable).toBe('borne_flojo');
    expect(borneFlojo.zona).toBe('claramente_fuera');

    const sobrecarga = evaluarTermografiaBornera({
      tempCalienteC: 72,
      tempReferenciaSanaC: 70,
      tempAmbienteC: 25,
      corrienteMedidaA: 17,
      corrienteReferenciaA: 16,
    });
    expect(sobrecarga.diagnosticoProbable).toBe('sobrecarga');
    expect(sobrecarga.zona).toBe('claramente_fuera');
  });

  it('AppViewModel ejecuta el puente de 1 toque desde Caída ΔV hacia Tablero e I_z', async () => {
    const db = new AlmacenamientoIndexedDb(`puente-etapa4-${Date.now()}`);
    const vm = new AppViewModel({
      repoAjustes: db,
      repoEquipamiento: db,
      repoSesiones: db,
      repoTablas: db,
      repoInforme: db,
    });
    await vm.inicializar();

    vm.caidaVm.actualizar({
      seccionMm2: 6,
      corrienteA: 28,
      aislamiento: 'xlpe_90',
      sector: 'Aire comedor',
    });

    await vm.irATableroDesdeCaida();
    expect(vm.estado.obtener().destino).toBe('tablero');
    const estTab = vm.tableroVm.estado.obtener();
    expect(estTab.seccionMm2).toBe(6);
    expect(estTab.corrienteProyectoIbA).toBe(28);
    expect(estTab.aislamiento).toBe('xlpe_90');
    expect(estTab.sector).toBe('Aire comedor');
    // Al recibir 6 mm² XLPE desde Caída ΔV recalcula automáticamente I_z0 y k_t
    expect(estTab.ampacidadBaseIz0A).toBeGreaterThan(45);
    expect(estTab.factorTemperaturaKt).toBeCloseTo(0.91, 2);

    await db.cerrar();
  });

  it('calcula ampacidad I_z0 según método constructivo, aislación, material y factores k_t/k_a/k_s (IEC 60364-5-52)', () => {
    // 2,5 mm² Cu PVC 70 °C en caño B1 (2 cargados): 24 A base IEC (30 °C) × k_t(40 °C) = 0,87 ≈ 20,9 A (~21 A AEA)
    const b1Pvc = obtenerAmpacidadBaseIec60364({
      metodo: 'B1',
      material: 'cobre',
      aislamiento: 'pvc_70',
      conductoresCargados: 2,
      seccionMm2: 2.5,
    });
    const kt40Pvc = calcularFactorTemperaturaKt({
      aislamiento: 'pvc_70',
      tempAmbienteC: 40,
      esEnterrado: false,
    });
    expect(b1Pvc.ampacidadBaseIz0A).toBe(24);
    expect(kt40Pvc).toBeCloseTo(0.87, 2);
    expect(b1Pvc.ampacidadBaseIz0A * kt40Pvc).toBeCloseTo(20.88, 1);

    // Pared aislante A1 reduce respecto a B1; XLPE 90 °C aumenta respecto a PVC 70 °C; Al < Cu
    const a1Pvc = obtenerAmpacidadBaseIec60364({
      metodo: 'A1',
      material: 'cobre',
      aislamiento: 'pvc_70',
      conductoresCargados: 2,
      seccionMm2: 2.5,
    });
    const b1Xlpe = obtenerAmpacidadBaseIec60364({
      metodo: 'B1',
      material: 'cobre',
      aislamiento: 'xlpe_90',
      conductoresCargados: 2,
      seccionMm2: 2.5,
    });
    const b1Al = obtenerAmpacidadBaseIec60364({
      metodo: 'B1',
      material: 'aluminio',
      aislamiento: 'pvc_70',
      conductoresCargados: 3,
      seccionMm2: 16,
    });
    expect(a1Pvc.ampacidadBaseIz0A).toBeLessThan(b1Pvc.ampacidadBaseIz0A);
    expect(b1Xlpe.ampacidadBaseIz0A).toBeGreaterThan(b1Pvc.ampacidadBaseIz0A);
    expect(b1Al.ampacidadBaseIz0A).toBeCloseTo(53, 0);

    expect(calcularFactorAgrupamientoKa(3)).toBeCloseTo(0.7, 2);
    expect(calcularFactorSueloKs(1.0, true)).toBeCloseTo(1.18, 2);
    expect(calcularFactorSueloKs(1.0, false)).toBe(1.0);
  });
});
