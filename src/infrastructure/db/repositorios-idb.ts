import { CONSTANTES_MATERIAL_DEFECTO, UMBRALES_DECISION_DEFECTO } from '../../model/core/tipos.js';
import {
  crearPerfilInstrumentoGenerico,
  type PerfilInstrumento,
} from '../../model/modulos/lazo-caida/instrumento.js';
import {
  crearJuegosPuentesIniciales,
  type JuegoPuente,
} from '../../model/modulos/lazo-caida/puentes.js';
import {
  crearTablasNormativasIniciales,
  type TablaNormativaVersionada,
} from '../../model/modulos/lazo-caida/tablas.js';
import type {
  AjustesAplicacion,
  CopiaRespaldoDatos,
  EntradaInformeObra,
  RepositorioAjustes,
  RepositorioEquipamiento,
  RepositorioInforme,
  RepositorioSesiones,
  RepositorioTablas,
  SesionMedicionGuardada,
} from '../../model/repositorios/interfaces.js';
import {
  abrirBaseDatosIeba,
  eliminarRegistroPorClave,
  guardarRegistro,
  NOMBRE_BD_IEBA,
  obtenerRegistroPorClave,
  obtenerTodosLosRegistros,
  reemplazarTodoEnTransaccion,
  VERSION_ESQUEMA_BD,
} from './indexeddb.js';
import {
  serializarRespaldoJson,
  validarYParsearRespaldoJson,
  type ResultadoValidacionRespaldo,
} from './respaldo-json.js';

/**
 * Construye los ajustes globales iniciales por defecto (tema claro, mano derecha, arco desactivado).
 * @returns Ajustes iniciales listos para persistir.
 */
export function crearAjustesIniciales(): AjustesAplicacion {
  const inst = crearPerfilInstrumentoGenerico();
  return {
    id: 'ajustes-globales',
    tema: 'claro',
    mano: 'derecha',
    controlArcoHabilitado: false,
    instrumentoActivoId: inst.id,
    umbrales: { ...UMBRALES_DECISION_DEFECTO },
    constantesMaterial: {
      cobre: { ...CONSTANTES_MATERIAL_DEFECTO.cobre },
      aluminio: { ...CONSTANTES_MATERIAL_DEFECTO.aluminio },
    },
    evaluacionesArco: [],
  };
}

/**
 * Contenedor de repositorios respaldados por una instancia de IndexedDB con respaldo JSON.
 */
export class AlmacenamientoIndexedDb
  implements
    RepositorioEquipamiento,
    RepositorioSesiones,
    RepositorioTablas,
    RepositorioAjustes,
    RepositorioInforme
{
  /** Promesa compartida de la conexión abierta a IndexedDB. */
  private readonly dbPromesa: Promise<IDBDatabase>;

  /**
   * Crea el adaptador de persistencia offline sobre IndexedDB.
   * @param nombreBd Nombre de base de datos (por defecto la base de producción).
   */
  constructor(nombreBd = NOMBRE_BD_IEBA) {
    this.dbPromesa = abrirBaseDatosIeba(nombreBd, VERSION_ESQUEMA_BD);
  }

  /** Cierra ordenadamente la conexión a IndexedDB (útil en pruebas). */
  async cerrar(): Promise<void> {
    const db = await this.dbPromesa;
    db.close();
  }

  /** Lista todos los perfiles de instrumento, sembrando el genérico si la base está vacía. */
  async listarInstrumentos(): Promise<readonly PerfilInstrumento[]> {
    const db = await this.dbPromesa;
    const existentes = await obtenerTodosLosRegistros<PerfilInstrumento>(db, 'instrumentos');
    if (existentes.length === 0) {
      const generico = crearPerfilInstrumentoGenerico();
      await guardarRegistro(db, 'instrumentos', generico);
      return [generico];
    }
    return existentes;
  }

  /** Guarda o actualiza un perfil de instrumento. */
  async guardarInstrumento(perfil: PerfilInstrumento): Promise<void> {
    const db = await this.dbPromesa;
    await guardarRegistro(db, 'instrumentos', perfil);
  }

  /** Elimina un perfil de instrumento por identificador. */
  async eliminarInstrumento(id: string): Promise<void> {
    const db = await this.dbPromesa;
    await eliminarRegistroPorClave(db, 'instrumentos', id);
  }

  /** Lista los juegos de puentes, creando los tres iniciales editables si no existen. */
  async listarPuentes(): Promise<readonly JuegoPuente[]> {
    const db = await this.dbPromesa;
    const existentes = await obtenerTodosLosRegistros<JuegoPuente>(db, 'puentes');
    if (existentes.length === 0) {
      const iniciales = crearJuegosPuentesIniciales();
      for (const puente of iniciales) {
        await guardarRegistro(db, 'puentes', puente);
      }
      return iniciales;
    }
    return existentes;
  }

  /** Guarda o actualiza un juego de puentes con su historial de calibraciones. */
  async guardarPuente(puente: JuegoPuente): Promise<void> {
    const db = await this.dbPromesa;
    await guardarRegistro(db, 'puentes', puente);
  }

  /** Elimina un juego de puentes por identificador. */
  async eliminarPuente(id: string): Promise<void> {
    const db = await this.dbPromesa;
    await eliminarRegistroPorClave(db, 'puentes', id);
  }

  /** Lista las sesiones ordenadas de la más reciente a la más antigua. */
  async listarSesiones(): Promise<readonly SesionMedicionGuardada[]> {
    const db = await this.dbPromesa;
    const todas = await obtenerTodosLosRegistros<SesionMedicionGuardada>(db, 'sesiones');
    return [...todas].sort((a, b) => b.fechaModificacionIso.localeCompare(a.fechaModificacionIso));
  }

  /** Recupera una sesión específica por id o null si no existe. */
  async obtenerSesion(id: string): Promise<SesionMedicionGuardada | null> {
    const db = await this.dbPromesa;
    return obtenerRegistroPorClave<SesionMedicionGuardada>(db, 'sesiones', id);
  }

  /** Persiste o actualiza una sesión de medición. */
  async guardarSesion(sesion: SesionMedicionGuardada): Promise<void> {
    const db = await this.dbPromesa;
    await guardarRegistro(db, 'sesiones', sesion);
  }

  /** Elimina una sesión por id. */
  async eliminarSesion(id: string): Promise<void> {
    const db = await this.dbPromesa;
    await eliminarRegistroPorClave(db, 'sesiones', id);
  }

  /** Lista las tablas normativas versionadas, inicializándolas como «a_verificar» si no existen. */
  async listarTablas(): Promise<readonly TablaNormativaVersionada[]> {
    const db = await this.dbPromesa;
    const existentes = await obtenerTodosLosRegistros<TablaNormativaVersionada>(db, 'tablas');
    if (existentes.length === 0) {
      const iniciales = crearTablasNormativasIniciales(new Date().toISOString());
      for (const tabla of iniciales) {
        await guardarRegistro(db, 'tablas', tabla);
      }
      return iniciales;
    }
    return existentes;
  }

  /** Persiste una tabla normativa actualizada. */
  async guardarTabla(tabla: TablaNormativaVersionada): Promise<void> {
    const db = await this.dbPromesa;
    await guardarRegistro(db, 'tablas', tabla);
  }

  /** Obtiene los ajustes globales, creando el registro inicial si aún no existe. */
  async obtenerAjustes(): Promise<AjustesAplicacion> {
    const db = await this.dbPromesa;
    const existente = await obtenerRegistroPorClave<AjustesAplicacion>(
      db,
      'ajustes',
      'ajustes-globales',
    );
    if (existente) {
      return existente;
    }
    const iniciales = crearAjustesIniciales();
    await guardarRegistro(db, 'ajustes', iniciales);
    return iniciales;
  }

  /** Guarda los ajustes globales de la aplicación. */
  async guardarAjustes(ajustes: AjustesAplicacion): Promise<void> {
    const db = await this.dbPromesa;
    await guardarRegistro(db, 'ajustes', ajustes);
  }

  /** Lista todas las entradas del cuaderno de Obra / Informe de la más reciente a la más antigua. */
  async listarEntradasInforme(): Promise<readonly EntradaInformeObra[]> {
    const db = await this.dbPromesa;
    const todas = await obtenerTodosLosRegistros<EntradaInformeObra>(db, 'informe');
    return [...todas].sort((a, b) => b.fechaIso.localeCompare(a.fechaIso));
  }

  /** Guarda una entrada en el cuaderno de Obra / Informe. */
  async guardarEntradaInforme(entrada: EntradaInformeObra): Promise<void> {
    const db = await this.dbPromesa;
    await guardarRegistro(db, 'informe', entrada);
  }

  /** Elimina una entrada del cuaderno de Obra / Informe. */
  async eliminarEntradaInforme(id: string): Promise<void> {
    const db = await this.dbPromesa;
    await eliminarRegistroPorClave(db, 'informe', id);
  }

  /** Elimina todas las entradas del cuaderno de Obra / Informe. */
  async limpiarInforme(): Promise<void> {
    const actuales = await this.listarEntradasInforme();
    for (const item of actuales) {
      await this.eliminarEntradaInforme(item.id);
    }
  }

  /**
   * Exporta todo el estado local (ajustes, instrumentos, puentes, tablas, sesiones e informe) como JSON.
   * @returns Cadena JSON lista para respaldo offline.
   */
  async exportarRespaldoJson(): Promise<string> {
    const [ajustes, instrumentos, puentes, tablas, sesiones, informe] = await Promise.all([
      this.obtenerAjustes(),
      this.listarInstrumentos(),
      this.listarPuentes(),
      this.listarTablas(),
      this.listarSesiones(),
      this.listarEntradasInforme(),
    ]);
    const respaldo: CopiaRespaldoDatos = {
      versionEsquema: VERSION_ESQUEMA_BD,
      fechaExportacionIso: new Date().toISOString(),
      aplicacion: 'calculadora-electrica-ieba',
      ajustes,
      instrumentos,
      puentes,
      tablas,
      sesiones,
      informe,
    };
    return serializarRespaldoJson(respaldo);
  }

  /**
   * Valida e importa una copia de respaldo JSON reemplazando atómicamente todos los almacenes.
   * @param textoJson Contenido del archivo de respaldo.
   * @returns Resultado indicando éxito o motivo de rechazo.
   */
  async importarRespaldoJson(textoJson: string): Promise<ResultadoValidacionRespaldo> {
    const validacion = validarYParsearRespaldoJson(textoJson);
    if (!validacion.ok) {
      return validacion;
    }
    const db = await this.dbPromesa;
    await reemplazarTodoEnTransaccion(db, {
      ajustes: [validacion.datos.ajustes],
      instrumentos: validacion.datos.instrumentos,
      puentes: validacion.datos.puentes,
      tablas: validacion.datos.tablas,
      sesiones: validacion.datos.sesiones,
      informe: validacion.datos.informe ?? [],
    });
    return validacion;
  }
}
