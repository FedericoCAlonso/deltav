import {
  actualizarFilaTabla,
  cambiarVerificacionTabla,
  type EstadoVerificacionTabla,
  type IdTablaNormativa,
  type TablaNormativaVersionada,
} from '../model/modulos/lazo-caida/tablas.js';
import type { RepositorioTablas } from '../model/repositorios/interfaces.js';
import type { NotificarSnackbar } from './equipamiento-vm.js';
import { EstadoObservable } from './observable.js';

/**
 * Estado observable de las tablas normativas editables y versionadas.
 */
export interface EstadoTablasVm {
  /** Catálogo completo de tablas con versión, fuente y marca de verificación. */
  readonly tablas: readonly TablaNormativaVersionada[];
}

/**
 * ViewModel de Tablas normativas: permite cargar valores verificados de AEA 90364,
 * versionar cada cambio y mantener la marca «a verificar» hasta confirmación explícita.
 */
export class TablasViewModel {
  /** Almacén observable de tablas. */
  readonly estado = new EstadoObservable<EstadoTablasVm>({ tablas: [] });

  /** Repositorio abstracto de tablas. */
  private readonly repo: RepositorioTablas;

  /** Notificador de snackbar. */
  private readonly notificar: NotificarSnackbar;

  /** Construye el ViewModel de tablas normativas. */
  constructor(repo: RepositorioTablas, notificar: NotificarSnackbar) {
    this.repo = repo;
    this.notificar = notificar;
  }

  /** Carga las tablas desde persistencia. */
  async cargar(): Promise<void> {
    const tablas = await this.repo.listarTablas();
    this.estado.establecer({ tablas });
  }

  /** Actualiza el valor y nota de una fila específica incrementando la versión de la tabla. */
  async editarFila(
    tablaId: IdTablaNormativa,
    claveFila: string,
    nuevoValor: number | null,
    nuevaNota?: string,
  ): Promise<void> {
    const tabla = this.estado.obtener().tablas.find((t) => t.id === tablaId);
    if (!tabla) return;
    const actualizada = actualizarFilaTabla(
      tabla,
      claveFila,
      nuevoValor,
      nuevaNota,
      new Date().toISOString(),
    );
    await this.repo.guardarTabla(actualizada);
    const tablas = await this.repo.listarTablas();
    this.estado.establecer({ tablas });
    this.notificar(`Tabla actualizada (v${actualizada.version}).`);
  }

  /** Cambia el estado de verificación y la fuente documental de una tabla. */
  async cambiarEstadoVerificacion(
    tablaId: IdTablaNormativa,
    estado: EstadoVerificacionTabla,
    fuente: string,
  ): Promise<void> {
    const tabla = this.estado.obtener().tablas.find((t) => t.id === tablaId);
    if (!tabla) return;
    const actualizada = cambiarVerificacionTabla(tabla, estado, fuente, new Date().toISOString());
    await this.repo.guardarTabla(actualizada);
    const tablas = await this.repo.listarTablas();
    this.estado.establecer({ tablas });
    this.notificar(
      estado === 'verificado_usuario'
        ? `Tabla «${actualizada.nombre}» marcada como verificada (v${actualizada.version}).`
        : `Tabla «${actualizada.nombre}» vuelta a estado «a verificar».`,
    );
  }
}
