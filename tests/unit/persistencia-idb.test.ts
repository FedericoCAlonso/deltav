import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { abrirBaseDatosIeba } from '../../src/infrastructure/db/indexeddb.js';
import { AlmacenamientoIndexedDb } from '../../src/infrastructure/db/repositorios-idb.js';
import { validarYParsearRespaldoJson } from '../../src/infrastructure/db/respaldo-json.js';
import { crearParametrosCircuitoIniciales } from '../../src/model/modulos/lazo-caida/circuito.js';

describe('Persistencia IndexedDB con migraciones y respaldo JSON', () => {
  it('migra el esquema de versión 1 a versión 2 conservando sesiones previas y creando índice por_fecha', async () => {
    const nombreBd = `test-migracion-${Date.now()}`;

    // Abrir en v1 y guardar una sesión manualmente
    const dbV1 = await abrirBaseDatosIeba(nombreBd, 1);
    expect(dbV1.version).toBe(1);
    await new Promise<void>((resolve, reject) => {
      const tx = dbV1.transaction('sesiones', 'readwrite');
      tx.objectStore('sesiones').put({
        id: 'sesion-v1',
        nombre: 'Obra heredada v1',
        fechaModificacionIso: '2026-01-15T10:00:00.000Z',
        circuito: crearParametrosCircuitoIniciales(),
        medicionesPares: [],
        puntosRecorrido: [],
        desenergizadoVerificado: true,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    dbV1.close();

    // Abrir en v2 y verificar migración
    const dbV2 = await abrirBaseDatosIeba(nombreBd, 2);
    expect(dbV2.version).toBe(2);
    const txLectura = dbV2.transaction('sesiones', 'readonly');
    expect(txLectura.objectStore('sesiones').indexNames.contains('por_fecha')).toBe(true);
    dbV2.close();

    // Leer con el repositorio de producción
    const repo = new AlmacenamientoIndexedDb(nombreBd);
    const sesiones = await repo.listarSesiones();
    expect(sesiones).toHaveLength(1);
    expect(sesiones[0]?.nombre).toBe('Obra heredada v1');
    await repo.cerrar();
  });

  it('siembra datos iniciales, exporta respaldo JSON y lo restaura en otra instancia', async () => {
    const bdOrigen = new AlmacenamientoIndexedDb(`test-origen-${Date.now()}`);
    const instrumentos = await bdOrigen.listarInstrumentos();
    expect(instrumentos).toHaveLength(1);
    expect(instrumentos[0]?.tipoConexion).toBe('2_hilos');

    const puentes = await bdOrigen.listarPuentes();
    expect(puentes).toHaveLength(3);

    const tablas = await bdOrigen.listarTablas();
    expect(tablas.every((t) => t.estado === 'a_verificar')).toBe(true);

    const ajustes = await bdOrigen.obtenerAjustes();
    await bdOrigen.guardarAjustes({ ...ajustes, tema: 'sol', mano: 'izquierda' });

    const json = await bdOrigen.exportarRespaldoJson();
    await bdOrigen.cerrar();

    // Importar en base destino limpia
    const bdDestino = new AlmacenamientoIndexedDb(`test-destino-${Date.now()}`);
    const resultadoImport = await bdDestino.importarRespaldoJson(json);
    expect(resultadoImport.ok).toBe(true);

    const ajustesRestaurados = await bdDestino.obtenerAjustes();
    expect(ajustesRestaurados.tema).toBe('sol');
    expect(ajustesRestaurados.mano).toBe('izquierda');
    await bdDestino.cerrar();
  });

  it('rechaza respaldos JSON malformados, de otra app o con versión no soportada', () => {
    expect(validarYParsearRespaldoJson('no es json').ok).toBe(false);
    expect(validarYParsearRespaldoJson('{"aplicacion":"otra-app"}').ok).toBe(false);
    expect(
      validarYParsearRespaldoJson(
        JSON.stringify({ aplicacion: 'calculadora-electrica-ieba', versionEsquema: 99 }),
      ).ok,
    ).toBe(false);
  });
});
