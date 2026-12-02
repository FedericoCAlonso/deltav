import {
  generarCsvInforme,
  generarTextoSegunFormato,
  normaPorDefectoParaTipo,
  PERFIL_PROFESIONAL_INICIAL,
  type FormatoSalidaInforme,
} from '../model/modulos/informe/generador-informe.js';
import type {
  EntradaInformeObra,
  PerfilProfesionalInforme,
  RepositorioInforme,
} from '../model/repositorios/interfaces.js';
import type { NotificarSnackbar } from './equipamiento-vm.js';
import { EstadoObservable } from './observable.js';

/**
 * Proveedor de metadatos de trazabilidad automática que `AppViewModel` inyecta a `InformeViewModel`.
 */
export interface ProveedorTrazabilidadInforme {
  /** Descripción legible del instrumento activo (nombre y tipo de conexión). */
  obtenerResumenInstrumento(): string;
  /** Estado consolidado de las tablas AEA 90364 (cuántas verificadas vs «a verificar»). */
  obtenerResumenTablasAea(): string;
  /** Perfil persistente del profesional y la calibración de equipos. */
  obtenerPerfilProfesional(): PerfilProfesionalInforme;
}

/**
 * Estado observable del cuaderno de Obra / Informe multi-obra.
 */
export interface EstadoInformeVm {
  /** Nombre editable de la obra o cliente activo. */
  readonly nombreObra: string;
  /** Lista única ordenada de obras presentes en el historial (más la activa). */
  readonly obrasDisponibles: readonly string[];
  /** Si es `true`, muestra y exporta todas las obras juntas en lugar de solo la obra activa. */
  readonly verTodasLasObras: boolean;
  /** Formato de salida seleccionado (`cliente_whatsapp`, `tecnico_completo` o `borrador_srt900`). */
  readonly formatoSalida: FormatoSalidaInforme;
  /** Entradas visibles según el filtro de obra activa (o todas si `verTodasLasObras`). */
  readonly entradas: readonly EntradaInformeObra[];
  /** Cantidad total de registros guardados sumando todas las obras. */
  readonly totalEntradasTodasObras: number;
  /** Resumen actual del estado de tablas AEA 90364. */
  readonly resumenTablasAea: string;
}

const PROVEEDOR_DEFECTO: ProveedorTrazabilidadInforme = {
  obtenerResumenInstrumento: () => 'Perfil genérico de obra',
  obtenerResumenTablasAea: () => 'Tablas AEA 90364 en estado «a verificar»',
  obtenerPerfilProfesional: () => PERFIL_PROFESIONAL_INICIAL,
};

/**
 * ViewModel del cuaderno de Obra / Informe: gestiona múltiples obras offline, adjunta trazabilidad
 * metrológica automáticamente en 1 toque y genera salidas para WhatsApp, Técnico/PDF, SRT 900/15 y CSV.
 */
export class InformeViewModel {
  /** Almacén observable del informe. */
  readonly estado = new EstadoObservable<EstadoInformeVm>({
    nombreObra: 'Obra actual',
    obrasDisponibles: ['Obra actual'],
    verTodasLasObras: false,
    formatoSalida: 'cliente_whatsapp',
    entradas: [],
    totalEntradasTodasObras: 0,
    resumenTablasAea: PROVEEDOR_DEFECTO.obtenerResumenTablasAea(),
  });

  private readonly repo: RepositorioInforme;
  private readonly notificar: NotificarSnackbar;
  private readonly trazabilidad: ProveedorTrazabilidadInforme;
  private todasLasEntradas: readonly EntradaInformeObra[] = [];

  /** Construye el ViewModel del informe de obra. */
  constructor(
    repo: RepositorioInforme,
    notificar: NotificarSnackbar,
    trazabilidad: ProveedorTrazabilidadInforme = PROVEEDOR_DEFECTO,
  ) {
    this.repo = repo;
    this.notificar = notificar;
    this.trazabilidad = trazabilidad;
  }

  /** Recalcula obras disponibles y lista filtrada manteniendo consistencia. */
  private proyectar(
    nombreObra: string,
    verTodasLasObras: boolean,
    formatoSalida: FormatoSalidaInforme,
  ): EstadoInformeVm {
    const obraLimpia = nombreObra.trim() || 'Obra actual';
    const conjuntoObras = new Set<string>([obraLimpia]);
    for (const item of this.todasLasEntradas) {
      if (item.obra.trim()) {
        conjuntoObras.add(item.obra.trim());
      }
    }
    const obrasDisponibles = [...conjuntoObras];
    const entradas = verTodasLasObras
      ? this.todasLasEntradas
      : this.todasLasEntradas.filter((e) => e.obra.trim() === obraLimpia);

    return {
      nombreObra,
      obrasDisponibles,
      verTodasLasObras,
      formatoSalida,
      entradas,
      totalEntradasTodasObras: this.todasLasEntradas.length,
      resumenTablasAea: this.trazabilidad.obtenerResumenTablasAea(),
    };
  }

  /** Carga las entradas guardadas desde IndexedDB. */
  async cargar(): Promise<void> {
    this.todasLasEntradas = await this.repo.listarEntradasInforme();
    const ant = this.estado.obtener();
    const obraReciente = this.todasLasEntradas[0]?.obra ?? ant.nombreObra;
    this.estado.establecer(this.proyectar(obraReciente, ant.verTodasLasObras, ant.formatoSalida));
  }

  /** Actualiza el resumen de tablas AEA cuando cambian en Ajustes. */
  refrescar(): void {
    const ant = this.estado.obtener();
    this.estado.establecer(this.proyectar(ant.nombreObra, ant.verTodasLasObras, ant.formatoSalida));
  }

  /** Cambia el nombre de la obra activa (para nuevas mediciones o renombrado rápido). */
  cambiarNombreObra(nombre: string): void {
    const ant = this.estado.obtener();
    this.estado.establecer(this.proyectar(nombre, ant.verTodasLasObras, ant.formatoSalida));
  }

  /** Selecciona una obra existente del historial sin borrar las demás. */
  seleccionarObra(nombreObra: string): void {
    const ant = this.estado.obtener();
    this.estado.establecer(this.proyectar(nombreObra, false, ant.formatoSalida));
  }

  /** Inicia una obra nueva manteniendo intactas las anteriores en IndexedDB. */
  crearNuevaObra(nombre: string): void {
    const limpio = nombre.trim() || `Obra ${new Date().toLocaleDateString('es-AR')}`;
    const ant = this.estado.obtener();
    this.estado.establecer(this.proyectar(limpio, false, ant.formatoSalida));
    this.notificar(`Obra activa cambiada a «${limpio}».`);
  }

  /** Alterna entre filtrar solo la obra activa o ver todas las obras guardadas. */
  alternarVerTodasLasObras(verTodas: boolean): void {
    const ant = this.estado.obtener();
    this.estado.establecer(this.proyectar(ant.nombreObra, verTodas, ant.formatoSalida));
  }

  /** Cambia el formato de salida del informe (WhatsApp, Técnico/PDF o Borrador SRT 900/15). */
  cambiarFormatoSalida(formatoSalida: FormatoSalidaInforme): void {
    const ant = this.estado.obtener();
    this.estado.establecer(this.proyectar(ant.nombreObra, ant.verTodasLasObras, formatoSalida));
  }

  /**
   * Agrega una nueva medición o cálculo al cuaderno de obra adjuntando automáticamente
   * trazabilidad de norma, instrumento activo y estado de tablas AEA 90364.
   */
  async agregarEntrada(
    datos: Omit<EntradaInformeObra, 'id' | 'obra' | 'fechaIso'>,
  ): Promise<EntradaInformeObra> {
    const ant = this.estado.obtener();
    const obra = ant.nombreObra.trim() || 'Obra actual';
    const entrada: EntradaInformeObra = {
      ...datos,
      id: `inf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      obra,
      fechaIso: new Date().toISOString(),
      normaReferencia: datos.normaReferencia ?? normaPorDefectoParaTipo(datos.tipo),
      instrumentoUsado: datos.instrumentoUsado ?? this.trazabilidad.obtenerResumenInstrumento(),
      estadoTablasAea: datos.estadoTablasAea ?? this.trazabilidad.obtenerResumenTablasAea(),
    };
    await this.repo.guardarEntradaInforme(entrada);
    this.todasLasEntradas = await this.repo.listarEntradasInforme();
    this.estado.establecer(this.proyectar(ant.nombreObra, ant.verTodasLasObras, ant.formatoSalida));
    this.notificar(`Guardado en informe (${obra}): ${entrada.sector}.`);
    return entrada;
  }

  /** Elimina una entrada ofreciendo Deshacer por snackbar. */
  async eliminarEntrada(id: string): Promise<void> {
    const eliminada = this.todasLasEntradas.find((e) => e.id === id);
    if (!eliminada) return;
    await this.repo.eliminarEntradaInforme(id);
    this.todasLasEntradas = await this.repo.listarEntradasInforme();
    const ant = this.estado.obtener();
    this.estado.establecer(this.proyectar(ant.nombreObra, ant.verTodasLasObras, ant.formatoSalida));
    this.notificar(`Se quitó «${eliminada.sector}» del informe.`, 'Deshacer', () => {
      void (async () => {
        await this.repo.guardarEntradaInforme(eliminada);
        this.todasLasEntradas = await this.repo.listarEntradasInforme();
        const estAct = this.estado.obtener();
        this.estado.establecer(
          this.proyectar(estAct.nombreObra, estAct.verTodasLasObras, estAct.formatoSalida),
        );
      })();
    });
  }

  /** Genera el texto del informe en el formato activo (o el formato solicitado). */
  generarTextoInforme(formato?: FormatoSalidaInforme): string {
    const est = this.estado.obtener();
    const fmt = formato ?? est.formatoSalida;
    return generarTextoSegunFormato(fmt, {
      nombreObra: est.verTodasLasObras ? 'Todas las obras' : est.nombreObra.trim() || 'Obra actual',
      entradas: est.entradas,
      perfil: this.trazabilidad.obtenerPerfilProfesional(),
      fechaIso: new Date().toISOString(),
      resumenTablasAea: est.resumenTablasAea,
    });
  }

  /** Genera la exportación CSV (`;`, BOM UTF-8) para Excel en español Argentina. */
  generarCsv(): string {
    const est = this.estado.obtener();
    return generarCsvInforme({
      nombreObra: est.verTodasLasObras ? 'Todas las obras' : est.nombreObra.trim() || 'Obra actual',
      entradas: est.entradas,
      perfil: this.trazabilidad.obtenerPerfilProfesional(),
      fechaIso: new Date().toISOString(),
      resumenTablasAea: est.resumenTablasAea,
    });
  }
}
