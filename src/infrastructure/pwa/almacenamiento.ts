/**
 * Resultado de la solicitud de almacenamiento persistente en el navegador.
 */
export interface EstadoAlmacenamientoPersistente {
  /** Indica si la API StorageManager.persist está disponible en el navegador. */
  readonly soportado: boolean;
  /** Indica si el almacenamiento quedó marcado como persistente. */
  readonly persistente: boolean;
}

/**
 * Solicita al navegador almacenamiento persistente para proteger IndexedDB ante limpieza automática.
 * @returns Estado resultante sin lanzar excepciones en navegadores sin soporte.
 */
export async function solicitarAlmacenamientoPersistente(): Promise<EstadoAlmacenamientoPersistente> {
  if (!('storage' in navigator) || typeof navigator.storage.persist !== 'function') {
    return { soportado: false, persistente: false };
  }
  try {
    const yaPersistente =
      typeof navigator.storage.persisted === 'function'
        ? await navigator.storage.persisted()
        : false;
    if (yaPersistente) {
      return { soportado: true, persistente: true };
    }
    const otorgado = await navigator.storage.persist();
    return { soportado: true, persistente: otorgado };
  } catch {
    return { soportado: true, persistente: false };
  }
}
