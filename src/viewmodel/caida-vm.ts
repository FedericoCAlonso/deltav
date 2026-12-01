import type {
  ConstantesMaterial,
  MaterialConductor,
  SistemaElectrico,
  UmbralesDecision,
} from '../model/core/tipos.js';
import {
  evaluarEscenarioCaida,
  type ModoCaidaTension,
  type ResultadoCaidaTension,
} from '../model/modulos/caida-tension/calculo-caida.js';
import { EstadoObservable } from './observable.js';

/**
 * Estado observable de la calculadora directa de Tensión y Corriente (Caída ΔV).
 * Funciona en una sola pantalla para diseñar un tramo o contrastar mediciones de tester + pinza.
 */
export interface EstadoCaidaVm {
  /** Modo de trabajo: solo calcular, tablero vs boca, o misma boca vacío vs carga. */
  readonly modo: ModoCaidaTension;
  /** Sistema eléctrico (monofásico 220 V o trifásico 380 V). */
  readonly sistema: SistemaElectrico;
  /** Tensión nominal de referencia (V). */
  readonly tensionNominalV: number;
  /** Material del conductor (cobre o aluminio). */
  readonly material: MaterialConductor;
  /** Sección de los conductores activos (mm²). */
  readonly seccionMm2: number;
  /** Largo estimado del tramo (m). */
  readonly largoM: number;
  /** Margen estimado de incertidumbre del largo (±m). */
  readonly margenLargoM: number;
  /** Temperatura estimada del conductor (°C). */
  readonly temperaturaC: number;
  /** Corriente de diseño o medida con pinza (A). */
  readonly corrienteA: number;
  /** Factor de potencia cos(φ). */
  readonly cosPhi: number;
  /** Tensión medida en tablero o en vacío (V). */
  readonly tensionOrigenV: number;
  /** Tensión medida en la boca con carga aplicada (V). */
  readonly tensionExtremoV: number;
  /** Nombre corto del sector o circuito para guardar en el informe. */
  readonly sector: string;
  /** Resultado calculado en tiempo real. */
  readonly resultado: ResultadoCaidaTension;
}

/**
 * ViewModel de la pantalla «Caída ΔV»: sin pasos obligatorios, recalcula en cada toque.
 */
export class CaidaViewModel {
  /** Almacén observable del estado de caída de tensión. */
  readonly estado: EstadoObservable<EstadoCaidaVm>;

  /** Proveedor de constantes de material desde Ajustes. */
  private readonly obtenerConstantes: (m: MaterialConductor) => ConstantesMaterial;

  /** Proveedor de umbrales editables desde Ajustes. */
  private readonly obtenerUmbrales: () => UmbralesDecision;

  /** Construye el ViewModel con valores típicos de obra en CABA/AMBA. */
  constructor(
    obtenerConstantes: (m: MaterialConductor) => ConstantesMaterial,
    obtenerUmbrales: () => UmbralesDecision,
  ) {
    this.obtenerConstantes = obtenerConstantes;
    this.obtenerUmbrales = obtenerUmbrales;

    const base: Omit<EstadoCaidaVm, 'resultado'> = {
      modo: 'calcular',
      sistema: 'monofasico',
      tensionNominalV: 220,
      material: 'cobre',
      seccionMm2: 2.5,
      largoM: 30,
      margenLargoM: 5,
      temperaturaC: 25,
      corrienteA: 10,
      cosPhi: 1.0,
      tensionOrigenV: 220,
      tensionExtremoV: 215,
      sector: 'Toma cocina',
    };

    this.estado = new EstadoObservable<EstadoCaidaVm>(this.recalcular(base));
  }

  /** Ejecuta el motor puro y devuelve el nuevo estado inmutable. */
  private recalcular(datos: Omit<EstadoCaidaVm, 'resultado'>): EstadoCaidaVm {
    const resultado = evaluarEscenarioCaida(
      {
        modo: datos.modo,
        sistema: datos.sistema,
        tensionNominalV: datos.tensionNominalV,
        material: datos.material,
        constantesMaterial: this.obtenerConstantes(datos.material),
        seccionMm2: datos.seccionMm2,
        largoM: datos.largoM,
        margenLargoM: datos.margenLargoM,
        temperaturaC: datos.temperaturaC,
        corrienteA: datos.corrienteA,
        cosPhi: datos.cosPhi,
        tensionOrigenV: datos.tensionOrigenV,
        tensionExtremoV: datos.tensionExtremoV,
      },
      this.obtenerUmbrales(),
    );
    return { ...datos, resultado };
  }

  /** Actualiza parcialmente los parámetros y recalcula de inmediato. */
  actualizar(parcial: Partial<Omit<EstadoCaidaVm, 'resultado'>>): void {
    this.estado.actualizar((ant) =>
      this.recalcular({
        modo: ant.modo,
        sistema: ant.sistema,
        tensionNominalV: ant.tensionNominalV,
        material: ant.material,
        seccionMm2: ant.seccionMm2,
        largoM: ant.largoM,
        margenLargoM: ant.margenLargoM,
        temperaturaC: ant.temperaturaC,
        corrienteA: ant.corrienteA,
        cosPhi: ant.cosPhi,
        tensionOrigenV: ant.tensionOrigenV,
        tensionExtremoV: ant.tensionExtremoV,
        sector: ant.sector,
        ...parcial,
      }),
    );
  }

  /** Cambia entre monofásico (220 V) y trifásico (380 V) ajustando tensiones típicas. */
  cambiarSistema(sistema: SistemaElectrico): void {
    const ant = this.estado.obtener();
    const tensionNominalV = sistema === 'trifasico' ? 380 : 220;
    const tensionOrigenV =
      sistema === 'trifasico' && ant.tensionOrigenV === 220
        ? 380
        : sistema === 'monofasico' && ant.tensionOrigenV === 380
          ? 220
          : ant.tensionOrigenV;
    const tensionExtremoV =
      sistema === 'trifasico' && ant.tensionExtremoV === 215
        ? 372
        : sistema === 'monofasico' && ant.tensionExtremoV === 372
          ? 215
          : ant.tensionExtremoV;
    this.actualizar({ sistema, tensionNominalV, tensionOrigenV, tensionExtremoV });
  }

  /** Recalcula ante cambios externos de constantes de material o umbrales. */
  refrescar(): void {
    this.actualizar({});
  }
}
