import { describe, expect, it } from 'vitest';
import { crearIntervalo } from '../../src/model/core/intervalo.js';
import {
  CONSTANTES_MATERIAL_DEFECTO,
  UMBRALES_DECISION_DEFECTO,
} from '../../src/model/core/tipos.js';
import { evaluarPruebaDiferencial } from '../../src/model/modulos/fuga-aislacion/calculo-fuga.js';
import { crearPerfilInstrumentoGenerico } from '../../src/model/modulos/lazo-caida/instrumento.js';
import {
  evaluarLazoDiferencialZs,
  evaluarPatEsquemaTt,
} from '../../src/model/modulos/lazo-caida/seguridad-lazo-pat.js';
import { FugaViewModel } from '../../src/viewmodel/fuga-vm.js';
import { LazoSimpleViewModel } from '../../src/viewmodel/lazo-simple-vm.js';

describe('Etapa 2 — Seguridad eléctrica en servicio: PAT TT, Lazo Z_s y Diferenciales', () => {
  it('evalúa Puesta a Tierra en esquema TT (R_A · I_Δn ≤ U_L) con margen operativo IEC 61557', () => {
    // 12 Ω con telurímetro 3 picas, ID 30 mA, U_L = 24 V, límite local 40 Ω -> compatible
    const ok = evaluarPatEsquemaTt({
      valorMedidoOhm: 12,
      instrumento: 'telurimetro_3p',
      sensibilidadDiferencialMa: 30,
      tensionLimiteContactoV: 24,
      limiteLocalMaximoOhm: 40,
      limiteVerificadoUsuario: false,
    });
    expect(ok.rMaxPorDiferencialOhm).toBeCloseTo(800, 3);
    expect(ok.limiteEfectivoOhm).toBe(40);
    expect(ok.zona).toBe('compatible');
    expect(ok.tensionContactoEstimadaV.max).toBeLessThan(1);

    // 30 Ω medido con lazo Z_s No-Trip frente a 40 Ω -> supera el margen 2/3 (26,67 Ω) -> no_concluyente
    const margen = evaluarPatEsquemaTt({
      valorMedidoOhm: 30,
      instrumento: 'lazo_zs_notrip',
      sensibilidadDiferencialMa: 30,
      tensionLimiteContactoV: 24,
      limiteLocalMaximoOhm: 40,
      limiteVerificadoUsuario: false,
    });
    expect(margen.limiteConMargenOperativoOhm).toBeCloseTo(40 * (2 / 3), 2);
    expect(margen.zona).toBe('no_concluyente');

    // 65 Ω supera el límite efectivo de 40 Ω -> claramente_fuera
    const alto = evaluarPatEsquemaTt({
      valorMedidoOhm: 65,
      instrumento: 'telurimetro_3p',
      sensibilidadDiferencialMa: 30,
      tensionLimiteContactoV: 24,
      limiteLocalMaximoOhm: 40,
      limiteVerificadoUsuario: true,
    });
    expect(alto.zona).toBe('claramente_fuera');
  });

  it('contrasta lazo diferencial Z_s (Z_boca - Z_TS), estima I_k y detecta inversión', () => {
    const tramoEsperado = crearIntervalo(0.35, 0.55);
    const ok = evaluarLazoDiferencialZs(
      {
        zTableroOhm: 0.45,
        zBocaOhm: 0.88,
        esperadoTramoOhm: tramoEsperado,
        tensionFaseV: 220,
        modoNoTrip: false,
      },
      UMBRALES_DECISION_DEFECTO,
    );
    expect(ok.deltaZBrutoOhm).toBeCloseTo(0.43, 3);
    expect(ok.corrienteFallaPresuntaBocaA).toBeCloseTo((0.95 * 220) / 0.88, 1);
    expect(ok.inversionDetectada).toBe(false);
    expect(ok.interpretacion.zona).toBe('compatible');

    // Inversión (Z_boca < Z_TS) -> no se recorta a 0, da no_concluyente
    const inv = evaluarLazoDiferencialZs(
      {
        zTableroOhm: 0.55,
        zBocaOhm: 0.4,
        esperadoTramoOhm: tramoEsperado,
        tensionFaseV: 220,
        modoNoTrip: true,
      },
      UMBRALES_DECISION_DEFECTO,
    );
    expect(inv.inversionDetectada).toBe(true);
    expect(inv.interpretacion.zona).toBe('no_concluyente');
  });

  it('evalúa ensayo de diferencial (0,5× / 1× 0° y 180° / 5× / rampa) para General y Selectivo S', () => {
    const sano = evaluarPruebaDiferencial({
      sensibilidadMa: 30,
      tipoTemporal: 'general',
      pruebaMedioIn: 'no_disparo',
      tiempo1x0Ms: 22,
      tiempo1x180Ms: 26,
      tiempo5xMs: 14,
      corrienteRampaMa: 22,
      limitesVerificadosUsuario: false,
    });
    expect(sano.zona).toBe('compatible');
    expect(sano.peorTiempo1xMs).toBe(26);

    // Disparo a 0,5× IΔn o rampa baja -> distingue fuga previa vs ID hipersensible
    const disparoMedio = evaluarPruebaDiferencial({
      sensibilidadMa: 30,
      tipoTemporal: 'general',
      pruebaMedioIn: 'disparo',
      tiempo1x0Ms: 20,
      tiempo1x180Ms: 21,
      tiempo5xMs: 12,
      corrienteRampaMa: 11,
      limitesVerificadosUsuario: false,
    });
    expect(disparoMedio.zona).toBe('claramente_fuera');
    expect(disparoMedio.veredictoGlobal).toBe('no_pasa');
    expect(disparoMedio.hipotesis.some((h) => h.titulo.includes('0,5 × I_Δn'))).toBe(true);
    expect(disparoMedio.hipotesis.some((h) => h.siguienteMedicion.includes('térmicas'))).toBe(true);

    // Selectivo tipo S demasiado rápido (pierde selectividad cronométrica)
    const selectivoRapido = evaluarPruebaDiferencial({
      sensibilidadMa: 300,
      tipoTemporal: 'selectivo_s',
      pruebaMedioIn: 'no_disparo',
      tiempo1x0Ms: 80,
      tiempo1x180Ms: 85,
      tiempo5xMs: 30,
      corrienteRampaMa: 210,
      limitesVerificadosUsuario: false,
    });
    expect(selectivoRapido.zona).toBe('claramente_fuera');
    expect(selectivoRapido.limiteMin1xMs).toBe(130);
    expect(selectivoRapido.limiteMin5xMs).toBe(50);

    // Solo semiciclo 0° sin 180° -> no_concluyente recordando IEC 61557-6
    const incompleto = evaluarPruebaDiferencial({
      sensibilidadMa: 30,
      tipoTemporal: 'general',
      pruebaMedioIn: 'no_disparo',
      tiempo1x0Ms: 24,
      tiempo1x180Ms: null,
      tiempo5xMs: 15,
      corrienteRampaMa: null,
      limitesVerificadosUsuario: false,
    });
    expect(incompleto.zona).toBe('no_concluyente');
    expect(incompleto.veredictoGlobal).toBe('parcial');
    expect(incompleto.hipotesis.some((h) => h.titulo.includes('semiciclo opuesto'))).toBe(true);

    // Ensayo completo Tipo A con CC pulsante, Test OK, U_f ≤ 24 V, 2× y 5× 0°/180° -> PASA
    const tipoAPasa = evaluarPruebaDiferencial({
      sensibilidadMa: 30,
      tipoTemporal: 'general',
      claseDiferencial: 'A',
      formaOndaEnsayo: 'cc_pulsante',
      botonTest: 'abre_ok',
      tensionContactoUfV: 6.5,
      tensionLimiteContactoV: 24,
      pruebaMedioIn: 'no_disparo',
      tiempo1x0Ms: 24,
      tiempo1x180Ms: 27,
      tiempo2xMs: 19,
      tiempo5xMs: 13,
      tiempo5x180Ms: 15,
      corrienteRampaMa: 36, // En CC pulsante Tipo A 30 mA la ventana es [10,5; 42] mA -> PASA
      limitesVerificadosUsuario: false,
    });
    expect(tipoAPasa.veredictoGlobal).toBe('pasa');
    expect(tipoAPasa.etiquetaVeredicto).toBe('PASA');
    expect(tipoAPasa.ventanaRampaMa.min).toBeCloseTo(10.5, 2);
    expect(tipoAPasa.ventanaRampaMa.max).toBeCloseTo(42, 2);
    expect(tipoAPasa.verificaciones.length).toBe(7);
    expect(tipoAPasa.verificaciones.every((v) => v.estado === 'pasa')).toBe(true);

    // Tensión de contacto U_f > U_L o botón Test que no abre -> NO PASA
    const fallaSeguridad = evaluarPruebaDiferencial({
      sensibilidadMa: 30,
      tipoTemporal: 'general',
      claseDiferencial: 'AC',
      botonTest: 'no_abre',
      tensionContactoUfV: 32,
      tensionLimiteContactoV: 24,
      pruebaMedioIn: 'no_ensayado',
      tiempo1x0Ms: null,
      tiempo1x180Ms: null,
      tiempo5xMs: null,
      corrienteRampaMa: null,
      limitesVerificadosUsuario: false,
    });
    expect(fallaSeguridad.veredictoGlobal).toBe('no_pasa');
    expect(fallaSeguridad.verificaciones.filter((v) => v.estado === 'no_pasa').length).toBe(2);
  });

  it('FugaViewModel y LazoSimpleViewModel integran fondo de escala configurable, diferencial y PAT/Z_s', () => {
    const fugaVm = new FugaViewModel();
    fugaVm.actualizar({ submodo: 'megohmetro', fondoEscalaMohm: 1000 });
    fugaVm.establecerLecturaMegohmetro('lineaTierra', { valorMohm: 1000, mayorQueEscala: true });
    expect(fugaVm.estado.obtener().fondoEscalaMohm).toBe(1000);
    expect(fugaVm.estado.obtener().resultadoMegohmetro.zona).toBe('compatible');

    fugaVm.actualizar({
      submodo: 'diferencial',
      pruebaMedioIn: 'no_disparo',
      tiempo1x0Ms: 25,
      tiempo1x180Ms: 27,
      tiempo5xMs: 16,
    });
    expect(fugaVm.estado.obtener().resultadoDiferencial.zona).toBe('compatible');

    const lazoVm = new LazoSimpleViewModel(
      (m) => CONSTANTES_MATERIAL_DEFECTO[m],
      () => crearPerfilInstrumentoGenerico(),
      () => [],
      () => UMBRALES_DECISION_DEFECTO,
    );
    lazoVm.actualizar({
      submodo: 'pat_zs',
      tipoVerificacionZs: 'pat_tt',
      patValorOhm: 15,
    });
    expect(lazoVm.estado.obtener().resultadoPatTt.zona).toBe('compatible');
  });
});
