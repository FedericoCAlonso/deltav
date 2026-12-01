/**
 * Contrato mínimo del objeto WakeLockSentinel estándar para tipado estricto.
 */
interface SentinelaPantalla {
  readonly released: boolean;
  release(): Promise<void>;
  addEventListener(tipo: 'release', oyente: () => void): void;
}

/**
 * Interfaz de acceso a `navigator.wakeLock` cuando el navegador lo implementa.
 */
interface NavegadorConWakeLock {
  readonly wakeLock?: {
    request(tipo: 'screen'): Promise<SentinelaPantalla>;
  };
}

/**
 * Controlador de bloqueo de apagado de pantalla (Screen Wake Lock API)
 * para mantener la pantalla encendida durante una sesión de medición en obra.
 */
export class ControladorPantallaActiva {
  /** Sentinela actualmente retenido, o null si no está activo. */
  private sentinela: SentinelaPantalla | null = null;

  /** Indica si la sesión desea mantener la pantalla encendida al volver a primer plano. */
  private deseado = false;

  /** Callback opcional invocado cuando cambia el estado activo. */
  private readonly alCambiarEstado: ((activo: boolean) => void) | undefined;

  /**
   * Crea el controlador y escucha cambios de visibilidad para readquirir el bloqueo.
   * @param alCambiarEstado Notificador opcional del estado activo/inactivo.
   */
  constructor(alCambiarEstado?: (activo: boolean) => void) {
    this.alCambiarEstado = alCambiarEstado;
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.deseado) {
          void this.activar();
        }
      });
    }
  }

  /**
   * Indica si el navegador actual soporta Screen Wake Lock.
   * @returns `true` si la API está presente.
   */
  estaSoportado(): boolean {
    const nav =
      typeof navigator !== 'undefined' ? (navigator as unknown as NavegadorConWakeLock) : undefined;
    return Boolean(nav?.wakeLock && typeof nav.wakeLock.request === 'function');
  }

  /**
   * Solicita mantener la pantalla encendida. Degrada en silencio si no hay soporte.
   * @returns `true` si el bloqueo quedó activo.
   */
  async activar(): Promise<boolean> {
    this.deseado = true;
    const nav =
      typeof navigator !== 'undefined' ? (navigator as unknown as NavegadorConWakeLock) : undefined;
    if (!nav?.wakeLock) {
      this.alCambiarEstado?.(false);
      return false;
    }
    try {
      this.sentinela = await nav.wakeLock.request('screen');
      this.sentinela.addEventListener('release', () => {
        this.alCambiarEstado?.(false);
      });
      this.alCambiarEstado?.(true);
      return true;
    } catch {
      this.alCambiarEstado?.(false);
      return false;
    }
  }

  /**
   * Libera el bloqueo de pantalla cuando termina la sesión de medición.
   */
  async desactivar(): Promise<void> {
    this.deseado = false;
    if (this.sentinela && !this.sentinela.released) {
      try {
        await this.sentinela.release();
      } catch {
        // Ignora errores de liberación ya completada por el sistema.
      }
    }
    this.sentinela = null;
    this.alCambiarEstado?.(false);
  }
}
