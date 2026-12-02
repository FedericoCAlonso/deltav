import {
  CONSTANTES_MATERIAL_DEFECTO,
  UMBRALES_DECISION_DEFECTO,
  type ConstantesMaterial,
  type MaterialConductor,
  type UmbralesDecision,
} from '../model/core/tipos.js';
import type {
  AjustesAplicacion,
  EntradaInformeObra,
  ManoDominante,
  PerfilProfesionalInforme,
  RegistroEvaluacionArco,
  RepositorioAjustes,
  RepositorioEquipamiento,
  RepositorioInforme,
  RepositorioSesiones,
  RepositorioTablas,
  SesionMedicionGuardada,
  TemaVisual,
} from '../model/repositorios/interfaces.js';
import { PERFIL_PROFESIONAL_INICIAL } from '../model/modulos/informe/generador-informe.js';
import { CaidaViewModel } from './caida-vm.js';
import { CircuitoViewModel } from './circuito-vm.js';
import { EquipamientoViewModel } from './equipamiento-vm.js';
import { EvaluacionArcoViewModel } from './evaluacion-arco-vm.js';
import { FugaViewModel } from './fuga-vm.js';
import { InformeViewModel } from './informe-vm.js';
import { LazoSimpleViewModel } from './lazo-simple-vm.js';
import { MedicionViewModel } from './medicion-vm.js';
import { EstadoObservable } from './observable.js';
import { TablasViewModel } from './tablas-vm.js';
import { TableroViewModel } from './tablero-vm.js';

/**
 * Destinos principales de la barra de navegación: 4 calculadoras directas de obra + Informe.
 * Los ajustes, equipo y tablas viven en una hoja accesible desde la barra superior para no cargar la navegación.
 */
export type DestinoNavegacion = 'caida' | 'lazo' | 'fuga' | 'tablero' | 'informe';

/**
 * Contrato abstracto de respaldo JSON para mantener el ViewModel desacoplado de IndexedDB.
 */
export interface ServicioRespaldo {
  /** Genera un respaldo JSON completo. */
  exportarRespaldoJson(): Promise<string>;
  /** Valida e importa un respaldo JSON completo. */
  importarRespaldoJson(
    textoJson: string,
  ): Promise<{ readonly ok: true } | { readonly ok: false; readonly error: string }>;
}

/**
 * Contrato abstracto opcional de Wake Lock (pantalla encendida durante medición).
 */
export interface ServicioPantallaActiva {
  estaSoportado(): boolean;
  activar(): Promise<boolean>;
  desactivar(): Promise<void>;
}

/**
 * Mensaje temporal en snackbar inferior con acción opcional (por ejemplo «Deshacer» o «Actualizar»).
 */
export interface MensajeSnackbar {
  /** Identificador monotónico del mensaje. */
  readonly id: number;
  /** Texto visible del aviso. */
  readonly mensaje: string;
  /** Etiqueta del botón de acción opcional. */
  readonly textoAccion?: string;
  /** Acción a ejecutar si el usuario toca el botón. */
  readonly alAccionar?: () => void;
}

/**
 * Estado observable del shell principal de la aplicación.
 */
export interface EstadoAppVm {
  /** Herramienta activa en la barra de navegación. */
  readonly destino: DestinoNavegacion;
  /** Controla la hoja modal de Ajustes, Instrumento y Tablas accesible desde la Top App Bar. */
  readonly ajustesAbiertos: boolean;
  /** Ajustes globales cargados (tema, mano, umbrales, constantes, arco experimental). */
  readonly ajustes: AjustesAplicacion;
  /** Lista de sesiones guardadas offline. */
  readonly sesiones: readonly SesionMedicionGuardada[];
  /** Identificador de la sesión actualmente abierta (o null si es nueva). */
  readonly sesionActivaId: string | null;
  /** Indica si el almacenamiento persistente fue otorgado. */
  readonly almacenamientoPersistente: boolean;
  /** Indica si la pantalla está retenida encendida por Wake Lock. */
  readonly pantallaActiva: boolean;
  /** Indica si el navegador soporta Wake Lock. */
  readonly pantallaActivaSoportada: boolean;
  /** Indica si el Service Worker tiene una versión nueva esperando activación. */
  readonly actualizacionDisponible: boolean;
  /** Mensaje activo en snackbar (o null si no hay ninguno). */
  readonly snackbar: MensajeSnackbar | null;
  /** Indica si la carga inicial desde persistencia terminó. */
  readonly inicializado: boolean;
}

/**
 * Dependencias inyectadas al ViewModel raíz (todas detrás de interfaces puras).
 */
export interface DependenciasAppVm {
  readonly repoAjustes: RepositorioAjustes;
  readonly repoEquipamiento: RepositorioEquipamiento;
  readonly repoSesiones: RepositorioSesiones;
  readonly repoTablas: RepositorioTablas;
  readonly repoInforme?: RepositorioInforme;
  readonly servicioRespaldo?: ServicioRespaldo;
  readonly servicioPantallaActiva?: ServicioPantallaActiva;
}

/** Repositorio en memoria por defecto si las pruebas no inyectan `repoInforme`. */
function crearRepoInformeMemoria(): RepositorioInforme {
  let entradas: EntradaInformeObra[] = [];
  return {
    listarEntradasInforme: async () => [...entradas],
    guardarEntradaInforme: async (e) => {
      entradas = [e, ...entradas.filter((x) => x.id !== e.id)];
    },
    eliminarEntradaInforme: async (id) => {
      entradas = entradas.filter((x) => x.id !== id);
    },
    limpiarInforme: async () => {
      entradas = [];
    },
  };
}

/**
 * ViewModel raíz de la Calculadora eléctrica IEBA: coordina las 4 herramientas directas de campo
 * (Caída ΔV, Lazo Ω, Fuga / Megóhmetro e Informe de obra) más la configuración de equipo/tablas.
 */
export class AppViewModel {
  /** Almacén observable del shell global. */
  readonly estado: EstadoObservable<EstadoAppVm>;

  /** ViewModel directo de Tensión y Corriente (Caída ΔV). */
  readonly caidaVm: CaidaViewModel;

  /** ViewModel directo de Continuidad / Lazo Ω (1 lectura + despeje opcional). */
  readonly lazoSimpleVm: LazoSimpleViewModel;

  /** ViewModel directo de Fuga (pinza mA), Aislación (MΩ) y Diferencial (ms/mA). */
  readonly fugaVm: FugaViewModel;

  /** ViewModel de la 4ª calculadora: Tablero, Ampacidad I_z, ITM/Corto, Balance/kVAr y Térmica. */
  readonly tableroVm: TableroViewModel;

  /** ViewModel del Cuaderno de Obra / Informe. */
  readonly informeVm: InformeViewModel;

  /** ViewModel avanzado de circuito (conservado para sesiones y pruebas). */
  readonly circuitoVm: CircuitoViewModel;

  /** ViewModel de perfiles de instrumento y calibración de puentes. */
  readonly equipamientoVm: EquipamientoViewModel;

  /** ViewModel avanzado de medición de pares y linealidad. */
  readonly medicionVm: MedicionViewModel;

  /** ViewModel de tablas normativas editables y versionadas. */
  readonly tablasVm: TablasViewModel;

  /** ViewModel del banco de pruebas interno para el control en arco experimental. */
  readonly evaluacionArcoVm: EvaluacionArcoViewModel;

  /** Dependencias inyectadas. */
  private readonly deps: DependenciasAppVm;

  /** Contador interno para identificar mensajes de snackbar. */
  private contadorSnackbar = 0;

  /** Temporizador de cierre automático para snackbars informativos. */
  private temporizadorSnackbar: ReturnType<typeof setTimeout> | null = null;

  /** Callback guardado para aplicar una actualización pendiente del Service Worker. */
  private aplicarActualizacionSwFn: (() => void) | null = null;

  /** Crea la instancia del ViewModel raíz y enlaza todos los sub-ViewModels. */
  constructor(deps: DependenciasAppVm) {
    this.deps = deps;

    const ajustesPorDefecto: AjustesAplicacion = {
      id: 'ajustes-globales',
      tema: 'claro',
      mano: 'derecha',
      controlArcoHabilitado: false,
      instrumentoActivoId: 'instrumento-generico-2h',
      umbrales: { ...UMBRALES_DECISION_DEFECTO },
      constantesMaterial: {
        cobre: { ...CONSTANTES_MATERIAL_DEFECTO.cobre },
        aluminio: { ...CONSTANTES_MATERIAL_DEFECTO.aluminio },
      },
      evaluacionesArco: [],
    };

    this.estado = new EstadoObservable<EstadoAppVm>({
      destino: 'caida',
      ajustesAbiertos: false,
      ajustes: ajustesPorDefecto,
      sesiones: [],
      sesionActivaId: null,
      almacenamientoPersistente: false,
      pantallaActiva: false,
      pantallaActivaSoportada: deps.servicioPantallaActiva?.estaSoportado() ?? false,
      actualizacionDisponible: false,
      snackbar: null,
      inicializado: false,
    });

    const notificar = (mensaje: string, textoAccion?: string, alAccionar?: () => void): void => {
      this.mostrarSnackbar(mensaje, textoAccion, alAccionar);
    };

    const obtenerConstantes = (material: MaterialConductor): ConstantesMaterial =>
      this.estado.obtener().ajustes.constantesMaterial[material];
    const obtenerUmbrales = (): UmbralesDecision => this.estado.obtener().ajustes.umbrales;

    this.circuitoVm = new CircuitoViewModel(obtenerConstantes);

    this.equipamientoVm = new EquipamientoViewModel(
      deps.repoEquipamiento,
      obtenerUmbrales,
      async (id) => {
        await this.actualizarAjustes({ instrumentoActivoId: id });
        this.medicionVm.recalcular();
        this.lazoSimpleVm.refrescar();
      },
      notificar,
    );

    this.tablasVm = new TablasViewModel(deps.repoTablas, notificar);

    this.caidaVm = new CaidaViewModel(
      obtenerConstantes,
      obtenerUmbrales,
      () =>
        this.tablasVm.estado.obtener().tablas.find((t) => t.id === 'limites-caida-tension') ?? null,
    );

    this.lazoSimpleVm = new LazoSimpleViewModel(
      obtenerConstantes,
      () => this.equipamientoVm.obtenerInstrumentoActivo(),
      () => this.equipamientoVm.estado.obtener().puentes,
      obtenerUmbrales,
    );

    this.fugaVm = new FugaViewModel();

    this.tableroVm = new TableroViewModel(
      () =>
        this.tablasVm.estado.obtener().tablas.find((t) => t.id === 'ampacidades-referencia') ??
        null,
    );

    this.informeVm = new InformeViewModel(
      deps.repoInforme ?? crearRepoInformeMemoria(),
      notificar,
      {
        obtenerResumenInstrumento: () => {
          const inst = this.equipamientoVm.obtenerInstrumentoActivo();
          return `${inst.nombre} (${inst.tipoConexion === '4_hilos' ? '4 hilos' : '2 hilos'})`;
        },
        obtenerResumenTablasAea: () => {
          const tablas = this.tablasVm.estado.obtener().tablas;
          if (tablas.length === 0) return 'Tablas AEA 90364: a verificar';
          const verificadas = tablas.filter((t) => t.estado === 'verificado_usuario').length;
          return verificadas === tablas.length
            ? `Todas verificadas por usuario (${verificadas}/${tablas.length})`
            : `${verificadas}/${tablas.length} verificadas (${tablas.length - verificadas} «a verificar»)`;
        },
        obtenerPerfilProfesional: () =>
          this.estado.obtener().ajustes.perfilProfesional ?? PERFIL_PROFESIONAL_INICIAL,
      },
    );

    this.medicionVm = new MedicionViewModel(
      () => this.circuitoVm.estado.obtener().parametros,
      () => this.equipamientoVm.obtenerInstrumentoActivo(),
      () => this.equipamientoVm.estado.obtener().puentes,
      obtenerUmbrales,
      notificar,
    );

    this.evaluacionArcoVm = new EvaluacionArcoViewModel(
      async (registro: RegistroEvaluacionArco) => {
        const actuales = this.estado.obtener().ajustes.evaluacionesArco;
        await this.actualizarAjustes({ evaluacionesArco: [...actuales, registro] });
      },
    );

    this.circuitoVm.estado.suscribir((estadoCircuito) => {
      this.medicionVm.sincronizarConSistema(estadoCircuito.parametros.sistema);
    });
    this.equipamientoVm.estado.suscribir(() => {
      this.medicionVm.recalcular();
      this.lazoSimpleVm.refrescar();
    });
    this.tablasVm.estado.suscribir(() => {
      this.caidaVm.refrescar();
      this.tableroVm.refrescar();
      this.informeVm.refrescar();
    });
  }

  /** Hidrata todo el estado desde los repositorios locales (IndexedDB o memoria). */
  async inicializar(): Promise<void> {
    const ajustes = await this.deps.repoAjustes.obtenerAjustes();
    this.estado.actualizar((ant) => ({ ...ant, ajustes }));
    await Promise.all([
      this.equipamientoVm.cargar(ajustes.instrumentoActivoId),
      this.tablasVm.cargar(),
      this.informeVm.cargar(),
    ]);
    const sesiones = await this.deps.repoSesiones.listarSesiones();
    this.circuitoVm.sincronizarConstantesMaterial();
    this.evaluacionArcoVm.cargarRegistros(ajustes.evaluacionesArco);
    this.caidaVm.refrescar();
    this.lazoSimpleVm.refrescar();
    this.tableroVm.refrescar();
    this.medicionVm.recalcular();

    this.estado.actualizar((ant) => ({
      ...ant,
      sesiones,
      inicializado: true,
    }));
  }

  /** Cambia la herramienta activa; activa Wake Lock en las herramientas de medición en vivo. */
  async navegar(destino: DestinoNavegacion): Promise<void> {
    this.estado.actualizar((ant) => ({
      ...ant,
      destino,
      snackbar: ant.actualizacionDisponible ? ant.snackbar : null,
    }));
    if (this.deps.servicioPantallaActiva) {
      const esMedicion = destino === 'lazo' || destino === 'fuga';
      if (esMedicion) {
        const activo = await this.deps.servicioPantallaActiva.activar();
        this.estado.actualizar((ant) => ({ ...ant, pantallaActiva: activo }));
      } else if (this.estado.obtener().pantallaActiva) {
        await this.deps.servicioPantallaActiva.desactivar();
        this.estado.actualizar((ant) => ({ ...ant, pantallaActiva: false }));
      }
    }
  }

  /** Abre o cierra la hoja modal de Ajustes, Instrumento y Tablas. */
  establecerAjustesAbiertos(abierto: boolean): void {
    this.estado.actualizar((ant) => ({ ...ant, ajustesAbiertos: abierto }));
  }

  /** Puente contextual de 1 toque: lleva el cable y corriente actuales de Caída ΔV a Tablero e I_z. */
  async irATableroDesdeCaida(): Promise<void> {
    const est = this.caidaVm.estado.obtener();
    this.tableroVm.cargarDesdeCaida({
      material: est.material,
      aislamiento: est.aislamiento,
      seccionMm2: est.seccionMm2,
      conductoresPorFase: est.conductoresPorFase,
      conductoresCargados: est.sistema === 'trifasico' ? 3 : 2,
      corrienteA: est.resultado.corrienteEfectivaA,
      sector: est.sector,
    });
    await this.navegar('tablero');
  }

  /** Puente contextual de 1 toque: lleva el cable y largo de Lazo Ω a Caída ΔV. */
  async irACaidaDesdeLazo(): Promise<void> {
    const est = this.lazoSimpleVm.estado.obtener();
    this.caidaVm.actualizar({
      sistema: est.sistema,
      material: est.material,
      seccionMm2: est.seccionActivosMm2,
      largoM: est.largoM,
      margenLargoM: est.margenLargoM,
      temperaturaC: est.temperaturaC,
      sector: est.sector,
    });
    await this.navegar('caida');
  }

  /** Alterna manualmente el bloqueo de pantalla encendida. */
  async alternarPantallaActiva(): Promise<void> {
    if (!this.deps.servicioPantallaActiva) return;
    if (this.estado.obtener().pantallaActiva) {
      await this.deps.servicioPantallaActiva.desactivar();
      this.estado.actualizar((ant) => ({ ...ant, pantallaActiva: false }));
    } else {
      const activo = await this.deps.servicioPantallaActiva.activar();
      this.estado.actualizar((ant) => ({ ...ant, pantallaActiva: activo }));
    }
  }

  /** Registra si el navegador otorgó almacenamiento persistente. */
  establecerAlmacenamientoPersistente(persistente: boolean): void {
    this.estado.actualizar((ant) => ({ ...ant, almacenamientoPersistente: persistente }));
  }

  /** Notifica que existe una nueva versión del Service Worker lista para instalar. */
  notificarActualizacionSw(aplicar: () => void): void {
    this.aplicarActualizacionSwFn = aplicar;
    this.estado.actualizar((ant) => ({ ...ant, actualizacionDisponible: true }));
    this.mostrarSnackbar('Hay una versión nueva disponible.', 'Actualizar', () => {
      this.aplicarActualizacionSwFn?.();
    });
  }

  /** Muestra un mensaje en el snackbar inferior con cierre automático (4 s si no es actualización SW). */
  mostrarSnackbar(mensaje: string, textoAccion?: string, alAccionar?: () => void): void {
    if (this.temporizadorSnackbar) {
      clearTimeout(this.temporizadorSnackbar);
      this.temporizadorSnackbar = null;
    }
    this.contadorSnackbar += 1;
    const idActual = this.contadorSnackbar;
    const nuevo: MensajeSnackbar = {
      id: idActual,
      mensaje,
      ...(textoAccion !== undefined ? { textoAccion } : {}),
      ...(alAccionar !== undefined ? { alAccionar } : {}),
    };
    this.estado.actualizar((ant) => ({ ...ant, snackbar: nuevo }));

    if (textoAccion !== 'Actualizar') {
      this.temporizadorSnackbar = setTimeout(() => {
        if (this.estado.obtener().snackbar?.id === idActual) {
          this.cerrarSnackbar();
        }
      }, 4500);
    }
  }

  /** Cierra el snackbar activo. */
  cerrarSnackbar(): void {
    if (this.temporizadorSnackbar) {
      clearTimeout(this.temporizadorSnackbar);
      this.temporizadorSnackbar = null;
    }
    this.estado.actualizar((ant) => ({ ...ant, snackbar: null }));
  }

  /** Actualiza y persiste ajustes globales. */
  async actualizarAjustes(parcial: Partial<AjustesAplicacion>): Promise<void> {
    const nuevos: AjustesAplicacion = { ...this.estado.obtener().ajustes, ...parcial };
    await this.deps.repoAjustes.guardarAjustes(nuevos);
    this.estado.actualizar((ant) => ({ ...ant, ajustes: nuevos }));
  }

  /** Actualiza y persiste los datos del profesional, matrícula y calibración para informes. */
  async actualizarPerfilProfesional(parcial: Partial<PerfilProfesionalInforme>): Promise<void> {
    const actual = this.estado.obtener().ajustes.perfilProfesional ?? PERFIL_PROFESIONAL_INICIAL;
    await this.actualizarAjustes({
      perfilProfesional: { ...actual, ...parcial },
    });
    this.informeVm.refrescar();
  }

  /** Cambia el tema visual (claro, oscuro o alto contraste para sol directo). */
  async cambiarTema(tema: TemaVisual): Promise<void> {
    await this.actualizarAjustes({ tema });
  }

  /** Cambia la preferencia de mano dominante (derecha o izquierda). */
  async cambiarMano(mano: ManoDominante): Promise<void> {
    await this.actualizarAjustes({ mano });
  }

  /** Activa o desactiva el componente experimental de control en arco. */
  async alternarControlArco(habilitado: boolean): Promise<void> {
    await this.actualizarAjustes({ controlArcoHabilitado: habilitado });
  }

  /** Actualiza uno o más umbrales de decisión y recalcula todas las vistas. */
  async actualizarUmbrales(parcial: Partial<UmbralesDecision>): Promise<void> {
    const actuales = this.estado.obtener().ajustes.umbrales;
    await this.actualizarAjustes({ umbrales: { ...actuales, ...parcial } });
    this.equipamientoVm.recalcularDerivas();
    this.caidaVm.refrescar();
    this.lazoSimpleVm.refrescar();
    this.tableroVm.refrescar();
    this.medicionVm.recalcular();
  }

  /** Actualiza constantes físicas de cobre o aluminio (resistividad / coeficiente térmico). */
  async actualizarConstantesMaterial(
    material: MaterialConductor,
    parcial: Partial<ConstantesMaterial>,
  ): Promise<void> {
    const actuales = this.estado.obtener().ajustes.constantesMaterial;
    const actualizado: ConstantesMaterial = { ...actuales[material], ...parcial };
    await this.actualizarAjustes({
      constantesMaterial: { ...actuales, [material]: actualizado },
    });
    this.circuitoVm.sincronizarConstantesMaterial();
    this.caidaVm.refrescar();
    this.lazoSimpleVm.refrescar();
    this.tableroVm.refrescar();
    this.medicionVm.recalcular();
  }

  /** Guarda la sesión actual de circuito y mediciones en persistencia offline. */
  async guardarSesionActual(): Promise<SesionMedicionGuardada> {
    const estadoCircuito = this.circuitoVm.estado.obtener();
    const datosMedicion = this.medicionVm.exportarParaSesion();
    const id = this.estado.obtener().sesionActivaId ?? `sesion-${Date.now()}`;
    const sesion: SesionMedicionGuardada = {
      id,
      nombre: estadoCircuito.nombreSesion.trim() || 'Sesión sin título',
      fechaModificacionIso: new Date().toISOString(),
      circuito: estadoCircuito.parametros,
      medicionesPares: datosMedicion.medicionesPares,
      puntosRecorrido: datosMedicion.puntosRecorrido,
      desenergizadoVerificado: datosMedicion.desenergizadoVerificado,
    };
    await this.deps.repoSesiones.guardarSesion(sesion);
    const sesiones = await this.deps.repoSesiones.listarSesiones();
    this.estado.actualizar((ant) => ({ ...ant, sesiones, sesionActivaId: id }));
    this.mostrarSnackbar(`Sesión «${sesion.nombre}» guardada offline.`);
    return sesion;
  }

  /** Abre una sesión previamente guardada en IndexedDB. */
  async cargarSesionGuardada(id: string): Promise<void> {
    const sesion = await this.deps.repoSesiones.obtenerSesion(id);
    if (!sesion) return;
    this.circuitoVm.cargarParametros(sesion.nombre, sesion.circuito);
    this.medicionVm.cargarSesion(
      sesion.medicionesPares,
      sesion.puntosRecorrido,
      sesion.desenergizadoVerificado,
    );
    this.estado.actualizar((ant) => ({ ...ant, sesionActivaId: sesion.id }));
    this.mostrarSnackbar(`Sesión «${sesion.nombre}» cargada.`);
  }

  /** Elimina una sesión guardada ofreciendo Deshacer por snackbar. */
  async eliminarSesionGuardada(id: string): Promise<void> {
    const eliminada = this.estado.obtener().sesiones.find((s) => s.id === id);
    if (!eliminada) return;
    await this.deps.repoSesiones.eliminarSesion(id);
    const sesiones = await this.deps.repoSesiones.listarSesiones();
    this.estado.actualizar((ant) => ({
      ...ant,
      sesiones,
      sesionActivaId: ant.sesionActivaId === id ? null : ant.sesionActivaId,
    }));
    this.mostrarSnackbar(`Se eliminó «${eliminada.nombre}».`, 'Deshacer', () => {
      void (async () => {
        await this.deps.repoSesiones.guardarSesion(eliminada);
        const restauradas = await this.deps.repoSesiones.listarSesiones();
        this.estado.actualizar((ant) => ({ ...ant, sesiones: restauradas }));
      })();
    });
  }

  /** Exporta todos los datos locales como texto JSON de copia de respaldo. */
  async exportarRespaldoJson(): Promise<string | null> {
    if (!this.deps.servicioRespaldo) return null;
    return this.deps.servicioRespaldo.exportarRespaldoJson();
  }

  /** Importa una copia de respaldo JSON validada y recarga todo el estado, con opción Deshacer. */
  async importarRespaldoJson(textoJson: string): Promise<boolean> {
    if (!this.deps.servicioRespaldo) return false;
    const respaldoPrevio = await this.deps.servicioRespaldo.exportarRespaldoJson();
    const resultado = await this.deps.servicioRespaldo.importarRespaldoJson(textoJson);
    if (!resultado.ok) {
      this.mostrarSnackbar(`Error al importar: ${resultado.error}`);
      return false;
    }
    await this.inicializar();
    this.mostrarSnackbar('Copia de respaldo restaurada correctamente.', 'Deshacer', () => {
      void (async () => {
        await this.deps.servicioRespaldo?.importarRespaldoJson(respaldoPrevio);
        await this.inicializar();
      })();
    });
    return true;
  }
}
