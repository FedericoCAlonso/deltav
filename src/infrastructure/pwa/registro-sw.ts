/**
 * Controlador de ciclo de vida del Service Worker para actualizar sin pérdida de trabajo.
 */
export interface ControladorActualizacionSw {
  /** Envía la señal al Service Worker en espera para activarse y recargar la app. */
  readonly aplicarActualizacion: () => void;
}

/**
 * Registra el Service Worker local (`/sw.js`) y avisa mediante callback cuando existe
 * una nueva versión lista en estado `waiting` para mostrar el snackbar de actualización.
 * @param alHaberActualizacion Callback invocado con la función para aplicar la actualización.
 * @returns Promesa resuelta al finalizar el intento de registro.
 */
export async function registrarServiceWorker(
  alHaberActualizacion: (controlador: ControladorActualizacionSw) => void,
): Promise<void> {
  if (!('serviceWorker' in navigator)) {
    return;
  }

  try {
    const registro = await navigator.serviceWorker.register('./sw.js', { scope: './' });

    /** Marca que el usuario confirmó aplicar la actualización desde el snackbar. */
    let actualizacionSolicitada = false;

    /** Notifica a la app si hay un SW esperando activación. */
    const notificarSiEspera = (worker: ServiceWorker | null): void => {
      if (!worker) return;
      alHaberActualizacion({
        aplicarActualizacion: () => {
          actualizacionSolicitada = true;
          worker.postMessage({ tipo: 'APLICAR_ACTUALIZACION' });
        },
      });
    };

    if (registro.waiting) {
      notificarSiEspera(registro.waiting);
    }

    registro.addEventListener('updatefound', () => {
      const instalando = registro.installing;
      if (!instalando) return;
      instalando.addEventListener('statechange', () => {
        if (instalando.state === 'installed' && navigator.serviceWorker.controller) {
          notificarSiEspera(instalando);
        }
      });
    });

    /** Bandera para evitar recargas múltiples ante `controllerchange`. */
    let recargando = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!actualizacionSolicitada || recargando) return;
      recargando = true;
      window.location.reload();
    });
  } catch (error) {
    console.warn('No se pudo registrar el Service Worker (normal en modo desarrollo Vite):', error);
  }
}
