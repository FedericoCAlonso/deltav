import type { UmbralesDecision } from '../model/core/tipos.js';
import {
  crearPerfilInstrumentoGenerico,
  type PerfilInstrumento,
} from '../model/modulos/lazo-caida/instrumento.js';
import {
  evaluarDerivaPuente,
  registrarCalibracionPuente,
  type EvaluacionDerivaPuente,
  type JuegoPuente,
  type TipoJuegoPuente,
} from '../model/modulos/lazo-caida/puentes.js';
import type { RepositorioEquipamiento } from '../model/repositorios/interfaces.js';
import { EstadoObservable } from './observable.js';

/**
 * Callback para notificar avisos y acciones de deshacer al snackbar global.
 */
export type NotificarSnackbar = (
  mensaje: string,
  textoAccion?: string,
  alAccionar?: () => void,
) => void;

/**
 * Estado observable de perfiles de instrumento y juegos de puentes calibrables.
 */
export interface EstadoEquipamientoVm {
  /** Lista de perfiles de instrumento disponibles. */
  readonly instrumentos: readonly PerfilInstrumento[];
  /** Identificador del perfil de instrumento seleccionado actualmente. */
  readonly instrumentoActivoId: string;
  /** Lista de juegos de puentes con su historial de calibración. */
  readonly puentes: readonly JuegoPuente[];
  /** Evaluación de deriva por identificador de juego de puente. */
  readonly derivasPorPuente: Readonly<Record<string, EvaluacionDerivaPuente>>;
}

/**
 * ViewModel de Equipamiento: administra perfiles de instrumento (2/4 hilos)
 * y la calibración con historial y alertas de deriva de cada juego de puentes.
 */
export class EquipamientoViewModel {
  /** Almacén observable del equipamiento. */
  readonly estado: EstadoObservable<EstadoEquipamientoVm>;

  /** Repositorio abstracto de equipamiento (IndexedDB en app, memoria en pruebas). */
  private readonly repo: RepositorioEquipamiento;

  /** Proveedor de umbrales de decisión vigentes. */
  private readonly obtenerUmbrales: () => UmbralesDecision;

  /** Callback para persistir el cambio de instrumento activo en ajustes. */
  private readonly alCambiarInstrumentoActivo: (id: string) => Promise<void>;

  /** Callback para mostrar notificaciones y deshacer por snackbar. */
  private readonly notificar: NotificarSnackbar;

  /**
   * Construye el ViewModel de equipamiento.
   */
  constructor(
    repo: RepositorioEquipamiento,
    obtenerUmbrales: () => UmbralesDecision,
    alCambiarInstrumentoActivo: (id: string) => Promise<void>,
    notificar: NotificarSnackbar,
  ) {
    this.repo = repo;
    this.obtenerUmbrales = obtenerUmbrales;
    this.alCambiarInstrumentoActivo = alCambiarInstrumentoActivo;
    this.notificar = notificar;
    const generico = crearPerfilInstrumentoGenerico();
    this.estado = new EstadoObservable<EstadoEquipamientoVm>({
      instrumentos: [generico],
      instrumentoActivoId: generico.id,
      puentes: [],
      derivasPorPuente: {},
    });
  }

  /** Recalcula el mapa de derivas de todos los juegos de puentes contra los umbrales vigentes. */
  private calcularDerivas(puentes: readonly JuegoPuente[]): Record<string, EvaluacionDerivaPuente> {
    const umbrales = this.obtenerUmbrales();
    const mapa: Record<string, EvaluacionDerivaPuente> = {};
    for (const puente of puentes) {
      mapa[puente.id] = evaluarDerivaPuente(puente, umbrales);
    }
    return mapa;
  }

  /** Carga instrumentos y puentes desde el repositorio. */
  async cargar(instrumentoActivoId: string): Promise<void> {
    const [instrumentos, puentes] = await Promise.all([
      this.repo.listarInstrumentos(),
      this.repo.listarPuentes(),
    ]);
    const activoValido = instrumentos.some((i) => i.id === instrumentoActivoId)
      ? instrumentoActivoId
      : (instrumentos[0]?.id ?? '');

    this.estado.establecer({
      instrumentos,
      instrumentoActivoId: activoValido,
      puentes,
      derivasPorPuente: this.calcularDerivas(puentes),
    });
  }

  /** Recalcula alertas de deriva cuando cambian los umbrales globales. */
  recalcularDerivas(): void {
    this.estado.actualizar((ant) => ({
      ...ant,
      derivasPorPuente: this.calcularDerivas(ant.puentes),
    }));
  }

  /** Devuelve el perfil de instrumento actualmente activo. */
  obtenerInstrumentoActivo(): PerfilInstrumento {
    const actual = this.estado.obtener();
    return (
      actual.instrumentos.find((i) => i.id === actual.instrumentoActivoId) ??
      actual.instrumentos[0] ??
      crearPerfilInstrumentoGenerico()
    );
  }

  /** Selecciona otro perfil de instrumento como activo. */
  async seleccionarInstrumento(id: string): Promise<void> {
    if (!this.estado.obtener().instrumentos.some((i) => i.id === id)) return;
    this.estado.actualizar((ant) => ({ ...ant, instrumentoActivoId: id }));
    await this.alCambiarInstrumentoActivo(id);
  }

  /** Guarda un perfil de instrumento nuevo o editado. */
  async guardarInstrumento(perfil: PerfilInstrumento): Promise<void> {
    await this.repo.guardarInstrumento(perfil);
    const instrumentos = await this.repo.listarInstrumentos();
    this.estado.actualizar((ant) => ({ ...ant, instrumentos }));
    this.notificar(`Perfil «${perfil.nombre}» guardado.`);
  }

  /** Elimina un perfil de instrumento (siempre conserva al menos uno) con opción Deshacer. */
  async eliminarInstrumento(id: string): Promise<void> {
    const actual = this.estado.obtener();
    if (actual.instrumentos.length <= 1) {
      this.notificar('Debe quedar al menos un perfil de instrumento activo.');
      return;
    }
    const eliminado = actual.instrumentos.find((i) => i.id === id);
    if (!eliminado) return;

    await this.repo.eliminarInstrumento(id);
    const restantes = await this.repo.listarInstrumentos();
    const nuevoActivo =
      actual.instrumentoActivoId === id ? (restantes[0]?.id ?? '') : actual.instrumentoActivoId;
    this.estado.actualizar((ant) => ({
      ...ant,
      instrumentos: restantes,
      instrumentoActivoId: nuevoActivo,
    }));
    if (nuevoActivo !== actual.instrumentoActivoId) {
      await this.alCambiarInstrumentoActivo(nuevoActivo);
    }

    this.notificar(`Se eliminó «${eliminado.nombre}».`, 'Deshacer', () => {
      void this.guardarInstrumento(eliminado);
    });
  }

  /** Crea y guarda un nuevo juego de puentes (ficha, cocodrilos, terminales). */
  async crearPuente(nombre: string, tipo: TipoJuegoPuente): Promise<JuegoPuente> {
    const nuevo: JuegoPuente = {
      id: `puente-${Date.now()}`,
      nombre: nombre.trim() || 'Nuevo juego de puentes',
      tipo,
      resistenciaOriginalOhm: 0.02,
      dispersionOriginalOhm: 0.005,
      resistenciaActualOhm: 0.02,
      dispersionActualOhm: 0.005,
      historial: [],
    };
    await this.repo.guardarPuente(nuevo);
    const puentes = await this.repo.listarPuentes();
    this.estado.actualizar((ant) => ({
      ...ant,
      puentes,
      derivasPorPuente: this.calcularDerivas(puentes),
    }));
    this.notificar(`Se creó «${nuevo.nombre}».`);
    return nuevo;
  }

  /** Registra una calibración sobre barra/toma patrón y alerta si se detecta deriva. */
  async calibrarPuente(
    puenteId: string,
    lecturasOhm: readonly number[],
    patronDescripcion: string,
    fechaIso = new Date().toISOString(),
  ): Promise<EvaluacionDerivaPuente | null> {
    const existente = this.estado.obtener().puentes.find((p) => p.id === puenteId);
    if (!existente || lecturasOhm.length === 0) return null;

    const { puente, deriva } = registrarCalibracionPuente(
      existente,
      lecturasOhm,
      patronDescripcion,
      fechaIso,
      this.obtenerUmbrales(),
    );

    await this.repo.guardarPuente(puente);
    const puentes = await this.repo.listarPuentes();
    this.estado.actualizar((ant) => ({
      ...ant,
      puentes,
      derivasPorPuente: this.calcularDerivas(puentes),
    }));

    this.notificar(
      deriva.alertaDeriva
        ? `Atención: ${deriva.mensaje}`
        : `Calibración de «${puente.nombre}» guardada.`,
    );
    return deriva;
  }

  /** Elimina un juego de puentes con acción Deshacer por snackbar. */
  async eliminarPuente(puenteId: string): Promise<void> {
    const eliminado = this.estado.obtener().puentes.find((p) => p.id === puenteId);
    if (!eliminado) return;
    await this.repo.eliminarPuente(puenteId);
    const puentes = await this.repo.listarPuentes();
    this.estado.actualizar((ant) => ({
      ...ant,
      puentes,
      derivasPorPuente: this.calcularDerivas(puentes),
    }));
    this.notificar(`Se eliminó «${eliminado.nombre}».`, 'Deshacer', () => {
      void (async () => {
        await this.repo.guardarPuente(eliminado);
        const restaurados = await this.repo.listarPuentes();
        this.estado.actualizar((ant) => ({
          ...ant,
          puentes: restaurados,
          derivasPorPuente: this.calcularDerivas(restaurados),
        }));
      })();
    });
  }
}
