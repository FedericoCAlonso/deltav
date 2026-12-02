import type {
  ConstantesMaterial,
  MaterialConductor,
  ParConductores,
  UmbralesDecision,
  ZonaInterpretacion,
} from '../core/tipos.js';
import type { ParametrosCircuito } from '../modulos/lazo-caida/circuito.js';
import type { PuntoRecorrido } from '../modulos/lazo-caida/coherencia.js';
import type { PerfilInstrumento } from '../modulos/lazo-caida/instrumento.js';
import type { JuegoPuente } from '../modulos/lazo-caida/puentes.js';
import type { TablaNormativaVersionada } from '../modulos/lazo-caida/tablas.js';

/**
 * Tema visual soportado por la interfaz Material 3.
 */
export type TemaVisual = 'claro' | 'oscuro' | 'sol';

/**
 * Preferencia de mano de uso para espejar controles en el tercio inferior.
 */
export type ManoDominante = 'derecha' | 'izquierda';

/**
 * Registro de un ensayo comparativo entre teclado/chips y control en arco experimental.
 */
export interface RegistroEvaluacionArco {
  /** Fecha ISO del ensayo. */
  readonly fechaIso: string;
  /** Método de entrada evaluado. */
  readonly metodo: 'teclado' | 'arco';
  /** Valor objetivo solicitado al operador. */
  readonly objetivo: number;
  /** Valor finalmente confirmado por el operador. */
  readonly ingresado: number;
  /** Error absoluto entre objetivo e ingresado. */
  readonly errorAbsoluto: number;
  /** Tiempo empleado en milisegundos. */
  readonly duracionMs: number;
}

/**
 * Preferencias persistentes del operador y configuración global de cálculo.
 */
export interface AjustesAplicacion {
  /** Identificador fijo del registro único de ajustes. */
  readonly id: 'ajustes-globales';
  /** Tema visual activo (claro, oscuro o alto contraste para sol directo). */
  readonly tema: TemaVisual;
  /** Mano predominante que define la alineación de controles en la zona del pulgar. */
  readonly mano: ManoDominante;
  /** Activa el componente experimental de control en arco (desactivado por defecto). */
  readonly controlArcoHabilitado: boolean;
  /** Identificador del perfil de instrumento seleccionado por defecto. */
  readonly instrumentoActivoId: string;
  /** Umbrales de decisión editables. */
  readonly umbrales: UmbralesDecision;
  /** Constantes físicas configurables por material. */
  readonly constantesMaterial: Record<MaterialConductor, ConstantesMaterial>;
  /** Historial local de pruebas de uso del control en arco vs teclado. */
  readonly evaluacionesArco: readonly RegistroEvaluacionArco[];
}

/**
 * Registro persistente de una medición individual de un par de conductores dentro de una sesión.
 */
export interface RegistroMedicionParGuardada {
  /** Identificador interno de la fila de medición. */
  readonly id: string;
  /** Par de conductores medido (por ejemplo Línea y Neutro). */
  readonly par: ParConductores;
  /** Lecturas repetidas en ohmios al reponer las puntas/puente. */
  readonly lecturasOhm: readonly number[];
  /** Identificador del juego de puentes utilizado, o null si no se restó puente. */
  readonly puenteId: string | null;
  /** Nota breve de obra. */
  readonly nota: string;
}

/**
 * Sesión completa de cálculo y medición de lazo/caída guardada offline.
 */
export interface SesionMedicionGuardada {
  /** Identificador único de la sesión. */
  readonly id: string;
  /** Nombre descriptivo de la obra o circuito. */
  readonly nombre: string;
  /** Marca temporal ISO de última modificación. */
  readonly fechaModificacionIso: string;
  /** Parámetros del circuito analizado. */
  readonly circuito: ParametrosCircuito;
  /** Mediciones de pares cargadas en el flujo guiado. */
  readonly medicionesPares: readonly RegistroMedicionParGuardada[];
  /** Puntos medidos a lo largo del recorrido para control de linealidad. */
  readonly puntosRecorrido: readonly PuntoRecorrido[];
  /** Confirma que el operador verificó ausencia de tensión antes de medir. */
  readonly desenergizadoVerificado: boolean;
}

/**
 * Contrato puro de persistencia de perfiles de instrumento y juegos de puentes.
 */
export interface RepositorioEquipamiento {
  /** Lista todos los perfiles de instrumento guardados. */
  listarInstrumentos(): Promise<readonly PerfilInstrumento[]>;
  /** Guarda o actualiza un perfil de instrumento. */
  guardarInstrumento(perfil: PerfilInstrumento): Promise<void>;
  /** Elimina un perfil de instrumento por id. */
  eliminarInstrumento(id: string): Promise<void>;
  /** Lista todos los juegos de puentes calibrables. */
  listarPuentes(): Promise<readonly JuegoPuente[]>;
  /** Guarda o actualiza un juego de puentes con su historial. */
  guardarPuente(puente: JuegoPuente): Promise<void>;
  /** Elimina un juego de puentes por id. */
  eliminarPuente(id: string): Promise<void>;
}

/**
 * Contrato puro de persistencia de sesiones de medición.
 */
export interface RepositorioSesiones {
  /** Lista todas las sesiones ordenadas por fecha descendente. */
  listarSesiones(): Promise<readonly SesionMedicionGuardada[]>;
  /** Obtiene una sesión por identificador o `null` si no existe. */
  obtenerSesion(id: string): Promise<SesionMedicionGuardada | null>;
  /** Guarda o actualiza una sesión completa. */
  guardarSesion(sesion: SesionMedicionGuardada): Promise<void>;
  /** Elimina una sesión por identificador. */
  eliminarSesion(id: string): Promise<void>;
}

/**
 * Contrato puro de persistencia de tablas normativas editables y versionadas.
 */
export interface RepositorioTablas {
  /** Lista todas las tablas almacenadas. */
  listarTablas(): Promise<readonly TablaNormativaVersionada[]>;
  /** Guarda o actualiza una tabla normativa versionada. */
  guardarTabla(tabla: TablaNormativaVersionada): Promise<void>;
}

/**
 * Contrato puro de persistencia de ajustes de la aplicación.
 */
export interface RepositorioAjustes {
  /** Lee los ajustes actuales o devuelve los valores iniciales por defecto. */
  obtenerAjustes(): Promise<AjustesAplicacion>;
  /** Persiste los ajustes actualizados. */
  guardarAjustes(ajustes: AjustesAplicacion): Promise<void>;
}

/**
 * Tipo de herramienta desde la cual se guardó un registro en el cuaderno de Obra / Informe.
 */
export type TipoEntradaInforme =
  | 'caida_tension'
  | 'lazo_continuidad'
  | 'pat_lazo_zs'
  | 'fuga_pinza'
  | 'megohmetro'
  | 'diferencial_id';

/**
 * Registro limpio de una verificación o cálculo guardado para el informe de una obra.
 */
export interface EntradaInformeObra {
  /** Identificador único del registro. */
  readonly id: string;
  /** Nombre de la obra o cliente (por ejemplo «Depto 4B — Caballito»). */
  readonly obra: string;
  /** Circuito o sector verificado (por ejemplo «Toma cocina», «Aire estar»). */
  readonly sector: string;
  /** Escenario o instrumento empleado. */
  readonly tipo: TipoEntradaInforme;
  /** Fecha ISO del registro. */
  readonly fechaIso: string;
  /** Valor principal destacado (por ejemplo «ΔV = 4,8 V (2,2 %)» o «0,44 Ω»). */
  readonly valorPrincipal: string;
  /** Datos de contexto resumidos (sección, largo, corriente o tensión de ensayo). */
  readonly datosEntrada: string;
  /** Zona de interpretación (o null si fue solo un cálculo de diseño sin medición). */
  readonly zona: ZonaInterpretacion | null;
  /** Resumen claro del resultado. */
  readonly conclusion: string;
}

/**
 * Contrato puro de persistencia del cuaderno de Obra / Informe.
 */
export interface RepositorioInforme {
  /** Lista todas las entradas guardadas, de la más reciente a la más antigua. */
  listarEntradasInforme(): Promise<readonly EntradaInformeObra[]>;
  /** Guarda una nueva entrada o actualiza una existente. */
  guardarEntradaInforme(entrada: EntradaInformeObra): Promise<void>;
  /** Elimina una entrada por identificador. */
  eliminarEntradaInforme(id: string): Promise<void>;
  /** Vacía todas las entradas del informe actual. */
  limpiarInforme(): Promise<void>;
}

/**
 * Estructura completa y versionada para exportar e importar copias de respaldo JSON.
 */
export interface CopiaRespaldoDatos {
  /** Versión del formato de respaldo para migraciones futuras. */
  readonly versionEsquema: number;
  /** Fecha ISO de generación del respaldo. */
  readonly fechaExportacionIso: string;
  /** Identificador de aplicación para validar origen. */
  readonly aplicacion: 'calculadora-electrica-ieba';
  /** Ajustes globales del usuario. */
  readonly ajustes: AjustesAplicacion;
  /** Perfiles de instrumento guardados. */
  readonly instrumentos: readonly PerfilInstrumento[];
  /** Juegos de puentes con historial de calibración. */
  readonly puentes: readonly JuegoPuente[];
  /** Tablas normativas editables y su estado de verificación. */
  readonly tablas: readonly TablaNormativaVersionada[];
  /** Sesiones de medición guardadas. */
  readonly sesiones: readonly SesionMedicionGuardada[];
  /** Entradas del cuaderno de Obra / Informe (opcional en respaldos v1/v2). */
  readonly informe?: readonly EntradaInformeObra[];
}
