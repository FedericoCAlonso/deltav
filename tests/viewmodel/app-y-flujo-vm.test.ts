import { describe, expect, it, vi } from 'vitest';
import { crearAjustesIniciales } from '../../src/infrastructure/db/repositorios-idb.js';
import {
  crearPerfilInstrumentoGenerico,
  type PerfilInstrumento,
} from '../../src/model/modulos/lazo-caida/instrumento.js';
import {
  crearJuegosPuentesIniciales,
  type JuegoPuente,
} from '../../src/model/modulos/lazo-caida/puentes.js';
import {
  crearTablasNormativasIniciales,
  type TablaNormativaVersionada,
} from '../../src/model/modulos/lazo-caida/tablas.js';
import type {
  AjustesAplicacion,
  RepositorioAjustes,
  RepositorioEquipamiento,
  RepositorioSesiones,
  RepositorioTablas,
  SesionMedicionGuardada,
} from '../../src/model/repositorios/interfaces.js';
import { AppViewModel, type ServicioPantallaActiva } from '../../src/viewmodel/app-vm.js';

/**
 * Crea repositorios en memoria pura para probar todos los ViewModels en Node sin DOM ni IndexedDB.
 */
function crearReposMemoria(): {
  repoAjustes: RepositorioAjustes;
  repoEquipamiento: RepositorioEquipamiento;
  repoSesiones: RepositorioSesiones;
  repoTablas: RepositorioTablas;
} {
  let ajustes: AjustesAplicacion = crearAjustesIniciales();
  let instrumentos: PerfilInstrumento[] = [crearPerfilInstrumentoGenerico()];
  let puentes: JuegoPuente[] = [...crearJuegosPuentesIniciales()];
  let tablas: TablaNormativaVersionada[] = [...crearTablasNormativasIniciales()];
  let sesiones: SesionMedicionGuardada[] = [];

  return {
    repoAjustes: {
      obtenerAjustes: async () => ajustes,
      guardarAjustes: async (a) => {
        ajustes = a;
      },
    },
    repoEquipamiento: {
      listarInstrumentos: async () => [...instrumentos],
      guardarInstrumento: async (p) => {
        instrumentos = [...instrumentos.filter((i) => i.id !== p.id), p];
      },
      eliminarInstrumento: async (id) => {
        instrumentos = instrumentos.filter((i) => i.id !== id);
      },
      listarPuentes: async () => [...puentes],
      guardarPuente: async (p) => {
        puentes = [...puentes.filter((x) => x.id !== p.id), p];
      },
      eliminarPuente: async (id) => {
        puentes = puentes.filter((x) => x.id !== id);
      },
    },
    repoSesiones: {
      listarSesiones: async () => [...sesiones],
      obtenerSesion: async (id) => sesiones.find((s) => s.id === id) ?? null,
      guardarSesion: async (s) => {
        sesiones = [...sesiones.filter((x) => x.id !== s.id), s];
      },
      eliminarSesion: async (id) => {
        sesiones = sesiones.filter((x) => x.id !== id);
      },
    },
    repoTablas: {
      listarTablas: async () => [...tablas],
      guardarTabla: async (t) => {
        tablas = [...tablas.filter((x) => x.id !== t.id), t];
      },
    },
  };
}

describe('ViewModels completos en entorno Node puro (sin DOM)', () => {
  it('orquesta circuito, flujo guiado de 3 pares, despeje, coherencia, linealidad y deshacer', async () => {
    const activar = vi.fn(async () => true);
    const desactivar = vi.fn(async () => {});
    const wakeLockMock: ServicioPantallaActiva = {
      estaSoportado: () => true,
      activar,
      desactivar,
    };

    const app = new AppViewModel({
      ...crearReposMemoria(),
      servicioPantallaActiva: wakeLockMock,
    });
    await app.inicializar();

    // Configurar circuito de referencia (2,5 mm² Cu, 30 m, 20 °C, 10 A, 220 V)
    app.circuitoVm.actualizar({
      largoMinM: 28,
      largoMaxM: 32,
      temperaturaMinC: 20,
      temperaturaMaxC: 20,
      seccionFaseMm2: 2.5,
      seccionNeutroMm2: 2.5,
      seccionTierraMm2: 2.5,
    });
    expect(app.circuitoVm.estado.obtener().resultado).not.toBeNull();

    // Navegar a Lazo activa Wake Lock automáticamente
    await app.navegar('lazo');
    expect(activar).toHaveBeenCalledTimes(1);
    expect(app.estado.obtener().pantallaActiva).toBe(true);

    // Flujo guiado: confirmar desenergizado y cargar 3 repeticiones por par (sin puente para simplificar)
    app.medicionVm.establecerDesenergizadoVerificado(true);
    app.medicionVm.cambiarPuenteDePar(0, null);
    app.medicionVm.cambiarPuenteDePar(1, null);
    app.medicionVm.cambiarPuenteDePar(2, null);

    // L-N ~ 0,42 Ω, L-PE ~ 0,42 Ω, N-PE ~ 0,42 Ω
    for (const r of [0.42, 0.421, 0.419]) app.medicionVm.agregarLectura(0, r);
    for (const r of [0.42, 0.42, 0.42]) app.medicionVm.agregarLectura(1, r);
    for (const r of [0.42, 0.42, 0.42]) app.medicionVm.agregarLectura(2, r);

    const estadoMed2H = app.medicionVm.estado.obtener();
    expect(estadoMed2H.despeje).not.toBeNull();
    expect(estadoMed2H.despeje?.porConductor.L?.valorCentralOhm).toBeCloseTo(0.21, 3);
    // Con equipo 2 hilos de resolución 0,01 Ω en 0,21 Ω, el cociente R_PE/R_F es honestamente no concluyente
    expect(estadoMed2H.relacionTierraFase?.interpretacion.zona).toBe('no_concluyente');

    // Al cambiar a un perfil de mayor resolución (0,001 Ω, 4 hilos), los controles pasan a compatible
    await app.equipamientoVm.guardarInstrumento({
      ...app.equipamientoVm.obtenerInstrumentoActivo(),
      id: 'inst-4h',
      nombre: 'Miliohmetro 4 hilos',
      tipoConexion: '4_hilos',
      resolucionOhm: 0.001,
      exactitudPorcentaje: 0.5,
      exactitudDigitos: 2,
      derivaCeroOhm: 0,
    });
    await app.equipamientoVm.seleccionarInstrumento('inst-4h');

    const estadoMed = app.medicionVm.estado.obtener();
    expect(estadoMed.relacionTierraFase?.interpretacion.zona).toBe('compatible');
    expect(estadoMed.simetriaFaseNeutro?.interpretacion.zona).toBe('compatible');
    expect(estadoMed.estimacionLargo?.interpretacion.zona).toBe('compatible');

    // Eliminar una lectura y deshacer desde el snackbar
    app.medicionVm.eliminarLectura(0, 2);
    expect(app.medicionVm.estado.obtener().pares[0].registro.lecturasOhm).toHaveLength(2);
    app.estado.obtener().snackbar?.alAccionar?.();
    expect(app.medicionVm.estado.obtener().pares[0].registro.lecturasOhm).toHaveLength(3);

    // Probar cambio a sistema trifásico con pares personalizados (L1-L2, L1-PE, L2-PE)
    app.circuitoVm.cambiarSistema('trifasico');
    expect(app.circuitoVm.estado.obtener().parametros.tensionNominalV).toBe(380);
    app.medicionVm.aplicarTriada('L1', 'L2', 'PE');
    expect(app.medicionVm.estado.obtener().pares[0].registro.par).toEqual({ a: 'L1', b: 'L2' });

    // Guardar sesión, eliminarla y deshacer
    const guardada = await app.guardarSesionActual();
    expect(app.estado.obtener().sesiones).toHaveLength(1);
    await app.eliminarSesionGuardada(guardada.id);
    expect(app.estado.obtener().sesiones).toHaveLength(0);

    // Salir de medición libera Wake Lock
    await app.navegar('informe');
    expect(desactivar).toHaveBeenCalledTimes(1);
    expect(app.estado.obtener().pantallaActiva).toBe(false);

    // Probar los nuevos ViewModels simples (Caída ΔV, Lazo 1 lectura, Fuga e Informe)
    app.caidaVm.actualizar({ modo: 'tablero_boca', tensionOrigenV: 220, tensionExtremoV: 211 });
    expect(app.caidaVm.estado.obtener().resultado.interpretacion?.zona).toBe('claramente_fuera');

    app.lazoSimpleVm.actualizar({ lecturaUnicaOhm: 0.42, largoM: 30, margenLargoM: 5 });
    expect(app.lazoSimpleVm.estado.obtener().largoEquivalenteM).toBeGreaterThan(20);

    app.fugaVm.actualizar({ submodo: 'pinza', fugaDirectaMa: 20, sensibilidadMa: 30 });
    expect(app.fugaVm.estado.obtener().resultadoPinza.zona).toBe('claramente_fuera');

    await app.informeVm.agregarEntrada({
      sector: 'Cocina',
      tipo: 'caida_tension',
      valorPrincipal: '9,0 V',
      datosEntrada: '2,5 mm² · 30 m · 10 A',
      zona: 'claramente_fuera',
      conclusion: 'Revisar empalme.',
    });
    expect(app.informeVm.generarTextoInforme()).toContain('Cocina');
  });

  it('calibración de puentes, tablas normativas verificables y evaluación del control en arco', async () => {
    const app = new AppViewModel(crearReposMemoria());
    await app.inicializar();

    const primerPuente = app.equipamientoVm.estado.obtener().puentes[0];
    expect(primerPuente).toBeDefined();
    if (primerPuente) {
      await app.equipamientoVm.calibrarPuente(
        primerPuente.id,
        [0.02, 0.021, 0.019],
        'Barra patrón',
      );
      const deriva = await app.equipamientoVm.calibrarPuente(
        primerPuente.id,
        [0.07, 0.072, 0.068],
        'Barra patrón',
      );
      expect(deriva?.alertaDeriva).toBe(true);
    }

    await app.tablasVm.editarFila('limites-caida-tension', 'iluminacion', 3);
    await app.tablasVm.cambiarEstadoVerificacion(
      'limites-caida-tension',
      'verificado_usuario',
      'AEA 90364-7-770',
    );
    const tablaActualizada = app.tablasVm.estado
      .obtener()
      .tablas.find((t) => t.id === 'limites-caida-tension');
    expect(tablaActualizada?.estado).toBe('verificado_usuario');
    expect(tablaActualizada?.version).toBe(3);

    // Evaluación comparativa interna del control en arco
    app.evaluacionArcoVm.iniciarEnsayo('teclado', 1000);
    await app.evaluacionArcoVm.confirmarValor(0.24, 2400);
    app.evaluacionArcoVm.iniciarEnsayo('arco', 3000);
    await app.evaluacionArcoVm.confirmarValor(0.43, 5200);
    const resumen = app.evaluacionArcoVm.estado.obtener().resumen;
    expect(resumen.ensayosTeclado).toBe(1);
    expect(resumen.ensayosArco).toBe(1);
    expect(resumen.tiempoMedioTecladoMs).toBe(1400);
    expect(resumen.tiempoMedioArcoMs).toBe(2200);
  });
});
