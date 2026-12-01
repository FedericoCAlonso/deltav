/**
 * Función suscriptora que recibe el nuevo estado cada vez que el almacén cambia.
 */
export type SuscriptorEstado<T> = (estado: T) => void;

/**
 * Función para cancelar una suscripción previamente registrada.
 */
export type CancelarSuscripcion = () => void;

/**
 * Contenedor observable minimalista y tipado para la capa ViewModel.
 * No depende del DOM ni de frameworks de vista, por lo que puede probarse en Node puro.
 */
export class EstadoObservable<T> {
  /** Instantánea actual del estado. */
  private estadoActual: T;

  /** Conjunto de suscriptores activos. */
  private readonly suscriptores = new Set<SuscriptorEstado<T>>();

  /**
   * Crea una instancia observable con un estado inicial.
   * @param estadoInicial Valor inicial inmutable del estado.
   */
  constructor(estadoInicial: T) {
    this.estadoActual = estadoInicial;
  }

  /**
   * Devuelve la instantánea vigente del estado.
   * @returns Estado actual.
   */
  obtener(): T {
    return this.estadoActual;
  }

  /**
   * Reemplaza el estado por uno nuevo y notifica a todos los suscriptores si cambió por referencia.
   * @param nuevoEstado Próximo estado.
   */
  establecer(nuevoEstado: T): void {
    if (Object.is(this.estadoActual, nuevoEstado)) {
      return;
    }
    this.estadoActual = nuevoEstado;
    for (const suscriptor of this.suscriptores) {
      suscriptor(this.estadoActual);
    }
  }

  /**
   * Actualiza el estado a partir de una función pura sobre el estado anterior.
   * @param transformador Función que produce el nuevo estado.
   */
  actualizar(transformador: (anterior: T) => T): void {
    this.establecer(transformador(this.estadoActual));
  }

  /**
   * Suscribe un oyente a los cambios futuros del estado.
   * @param suscriptor Función a invocar en cada cambio.
   * @returns Función para cancelar la suscripción.
   */
  suscribir(suscriptor: SuscriptorEstado<T>): CancelarSuscripcion {
    this.suscriptores.add(suscriptor);
    return () => {
      this.suscriptores.delete(suscriptor);
    };
  }
}
