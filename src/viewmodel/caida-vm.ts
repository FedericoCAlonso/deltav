import type {
  ConstantesMaterial,
  MaterialConductor,
  UmbralesDecision,
} from '../model/core/tipos.js';
import {
  evaluarEscenarioCaida,
  type ModoCaidaTension,
  type ModoEntradaCarga,
  type ResultadoCaidaTension,
  type SistemaCaidaTension,
  type TipoAislamiento,
  type TipoReferenciaAguasArriba,
} from '../model/modulos/caida-tension/calculo-caida.js';
import { REACTANCIA_ESTANDAR_OHM_POR_KM } from '../model/modulos/caida-tension/norma-iec60364.js';
import type {
  EstadoVerificacionTabla,
  TablaNormativaVersionada,
} from '../model/modulos/lazo-caida/tablas.js';
import { EstadoObservable } from './observable.js';

/**
 * Preset de caída admisible proveniente de la tabla editable «Límites de caída de tensión» (AEA 90364).
 */
export interface PresetCaidaAea {
  /** Clave estable de la fila (p. ej. `iluminacion`, `tomacorrientes`). */
  readonly clave: string;
  /** Etiqueta legible del tipo de circuito. */
  readonly etiqueta: string;
  /** Límite porcentual cargado por el usuario (%). */
  readonly porcentaje: number;
  /** Estado de verificación de la tabla (`a_verificar` o `verificado_usuario`). */
  readonly estadoTabla: EstadoVerificacionTabla;
  /** Fuente documental declarada en la tabla. */
  readonly fuenteTabla: string;
}

/**
 * Estado observable de la calculadora directa de Tensión y Corriente (Caída ΔV).
 * Combina el dimensionamiento normativo IEC 60364-5-52 / Guía-Anexo-BT 2 con el contraste
 * diferencial de mediciones en obra (descuento aguas arriba en TS y control de deriva de red).
 */
export interface EstadoCaidaVm {
  /** Modo de trabajo: diseño normativo, tablero vs boca, o misma boca vacío vs carga. */
  readonly modo: ModoCaidaTension;
  /** Sistema eléctrico (monofásico 220 V, trifásico 380 V o corriente continua). */
  readonly sistema: SistemaCaidaTension;
  /** Tensión nominal de referencia (V). */
  readonly tensionNominalV: number;
  /** Material del conductor (cobre o aluminio). */
  readonly material: MaterialConductor;
  /** Tipo de aislamiento para la conductividad conservadora (PVC 70 °C o XLPE/EPR 90 °C). */
  readonly aislamiento: TipoAislamiento;
  /** Sección individual de los conductores activos seleccionados (mm²). */
  readonly seccionMm2: number;
  /** Cantidad de conductores en paralelo por fase (`n ≥ 1`). */
  readonly conductoresPorFase: number;
  /** Largo simple estimado del tramo (m). */
  readonly largoM: number;
  /** Margen estimado de incertidumbre del largo (±m). */
  readonly margenLargoM: number;
  /** Temperatura física estimada del cable durante la medición en campo (°C). */
  readonly temperaturaC: number;
  /** Modo de ingreso de la carga: corriente directa (A) o potencia activa (W). */
  readonly modoCarga: ModoEntradaCarga;
  /** Corriente de diseño o medida con pinza (A). */
  readonly corrienteA: number;
  /** Potencia activa de la carga (W), utilizada cuando `modoCarga === 'potencia'`. */
  readonly potenciaW: number;
  /** Factor de potencia cos(φ). */
  readonly cosPhi: number;
  /** Caída de tensión máxima admisible editable (%, a verificar según AEA 90364). */
  readonly caidaAdmisiblePorcentaje: number;
  /** Permite omitir reactancia (x = 0) cuando es reglamentariamente válido (CC o Cu < 35 / Al < 70). */
  readonly despreciarReactanciaSiPermitido: boolean;
  /** Reactancia inductiva por unidad de longitud x (Ω/km, por defecto 0,08). */
  readonly reactanciaOhmPorKm: number;
  /** Indica si los conductores van físicamente separados (dispara advertencia sobre x = 0,08). */
  readonly conductoresSeparados: boolean;
  /** Activa el cálculo opcional de afinación térmica por temperatura real de servicio θ. */
  readonly usarAfinacionTermica: boolean;
  /** Temperatura ambiente del medio θ₀ (°C) para afinación térmica (p. ej. 25 °C o 40 °C). */
  readonly temperaturaAmbienteAfinacionC: number;
  /** Intensidad máxima admisible total corregida I_máx (A) para afinación térmica. */
  readonly corrienteMaxAdmisibleA: number;
  /** Tensión medida en tablero o en vacío al inicio de la prueba (V). */
  readonly tensionOrigenV: number;
  /** Tensión medida en la boca con carga aplicada (V). */
  readonly tensionExtremoV: number;
  /** Segunda lectura opcional en origen/vacío al terminar para detectar deriva de red (V). */
  readonly tensionOrigenDespuesV: number | null;
  /** Tipo de referencia medida en el TS para descontar aguas arriba en modo `misma_boca`. */
  readonly tipoAguasArriba: TipoReferenciaAguasArriba;
  /** Valor de la referencia aguas arriba en el TS (V si `delta_v_ts`, Ω si `impedancia_ts`). */
  readonly valorAguasArriba: number | null;
  /** Nombre corto del sector o circuito para guardar en el informe. */
  readonly sector: string;
  /** Presets de caída admisible cargados por el usuario en Ajustes → Tablas AEA 90364. */
  readonly presetsCaidaAea: readonly PresetCaidaAea[];
  /** Resultado calculado en tiempo real. */
  readonly resultado: ResultadoCaidaTension;
}

/** Campos editables internos de CaidaViewModel. */
type CamposCaidaEditables = Omit<EstadoCaidaVm, 'resultado' | 'presetsCaidaAea'>;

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

  /** Proveedor opcional de la tabla editable de límites de caída de tensión (AEA 90364). */
  private readonly obtenerTablaLimites: () => TablaNormativaVersionada | null;

  /** Construye el ViewModel con valores típicos de obra en CABA/AMBA. */
  constructor(
    obtenerConstantes: (m: MaterialConductor) => ConstantesMaterial,
    obtenerUmbrales: () => UmbralesDecision,
    obtenerTablaLimites: () => TablaNormativaVersionada | null = () => null,
  ) {
    this.obtenerConstantes = obtenerConstantes;
    this.obtenerUmbrales = obtenerUmbrales;
    this.obtenerTablaLimites = obtenerTablaLimites;

    const base: CamposCaidaEditables = {
      modo: 'calcular',
      sistema: 'monofasico',
      tensionNominalV: 220,
      material: 'cobre',
      aislamiento: 'pvc_70',
      seccionMm2: 2.5,
      conductoresPorFase: 1,
      largoM: 30,
      margenLargoM: 5,
      temperaturaC: 25,
      modoCarga: 'corriente',
      corrienteA: 10,
      potenciaW: 2200,
      cosPhi: 0.9,
      caidaAdmisiblePorcentaje: 3,
      despreciarReactanciaSiPermitido: false,
      reactanciaOhmPorKm: REACTANCIA_ESTANDAR_OHM_POR_KM,
      conductoresSeparados: false,
      usarAfinacionTermica: false,
      temperaturaAmbienteAfinacionC: 40,
      corrienteMaxAdmisibleA: 21,
      tensionOrigenV: 220,
      tensionExtremoV: 215,
      tensionOrigenDespuesV: null,
      tipoAguasArriba: 'ninguno',
      valorAguasArriba: null,
      sector: 'Toma cocina',
    };

    this.estado = new EstadoObservable<EstadoCaidaVm>(this.recalcular(base));
  }

  /** Extrae los presets numéricos ya cargados en la tabla editable de límites de caída. */
  private leerPresetsAea(): readonly PresetCaidaAea[] {
    const tabla = this.obtenerTablaLimites();
    if (!tabla) return [];
    const lista: PresetCaidaAea[] = [];
    for (const fila of tabla.filas) {
      if (fila.valor !== null && Number.isFinite(fila.valor) && fila.valor > 0) {
        lista.push({
          clave: fila.clave,
          etiqueta: fila.etiqueta,
          porcentaje: fila.valor,
          estadoTabla: tabla.estado,
          fuenteTabla: tabla.fuente,
        });
      }
    }
    return lista;
  }

  /** Ejecuta el motor puro y devuelve el nuevo estado inmutable. */
  private recalcular(datos: CamposCaidaEditables): EstadoCaidaVm {
    const resultado = evaluarEscenarioCaida(
      {
        modo: datos.modo,
        sistema: datos.sistema,
        tensionNominalV: datos.tensionNominalV,
        material: datos.material,
        constantesMaterial: this.obtenerConstantes(datos.material),
        aislamiento: datos.aislamiento,
        seccionMm2: datos.seccionMm2,
        conductoresPorFase: datos.conductoresPorFase,
        largoM: datos.largoM,
        margenLargoM: datos.margenLargoM,
        temperaturaC: datos.temperaturaC,
        modoCarga: datos.modoCarga,
        corrienteA: datos.corrienteA,
        potenciaW: datos.potenciaW,
        cosPhi: datos.cosPhi,
        caidaAdmisiblePorcentaje: datos.caidaAdmisiblePorcentaje,
        despreciarReactanciaSiPermitido: datos.despreciarReactanciaSiPermitido,
        reactanciaOhmPorKm: datos.reactanciaOhmPorKm,
        conductoresSeparados: datos.conductoresSeparados,
        ...(datos.usarAfinacionTermica
          ? {
              afinacionTermica: {
                temperaturaAmbienteC: datos.temperaturaAmbienteAfinacionC,
                corrienteMaxAdmisibleA: datos.corrienteMaxAdmisibleA,
              },
            }
          : {}),
        tensionOrigenV: datos.tensionOrigenV,
        tensionExtremoV: datos.tensionExtremoV,
        ...(datos.tensionOrigenDespuesV !== null
          ? { tensionOrigenDespuesV: datos.tensionOrigenDespuesV }
          : {}),
        ...(datos.tipoAguasArriba !== 'ninguno' && datos.valorAguasArriba !== null
          ? {
              referenciaAguasArriba: {
                tipo: datos.tipoAguasArriba,
                valor: datos.valorAguasArriba,
              },
            }
          : {}),
      },
      this.obtenerUmbrales(),
    );
    return { ...datos, presetsCaidaAea: this.leerPresetsAea(), resultado };
  }

  /** Actualiza parcialmente los parámetros y recalcula de inmediato. */
  actualizar(parcial: Partial<CamposCaidaEditables>): void {
    this.estado.actualizar((ant) =>
      this.recalcular({
        modo: ant.modo,
        sistema: ant.sistema,
        tensionNominalV: ant.tensionNominalV,
        material: ant.material,
        aislamiento: ant.aislamiento,
        seccionMm2: ant.seccionMm2,
        conductoresPorFase: ant.conductoresPorFase,
        largoM: ant.largoM,
        margenLargoM: ant.margenLargoM,
        temperaturaC: ant.temperaturaC,
        modoCarga: ant.modoCarga,
        corrienteA: ant.corrienteA,
        potenciaW: ant.potenciaW,
        cosPhi: ant.cosPhi,
        caidaAdmisiblePorcentaje: ant.caidaAdmisiblePorcentaje,
        despreciarReactanciaSiPermitido: ant.despreciarReactanciaSiPermitido,
        reactanciaOhmPorKm: ant.reactanciaOhmPorKm,
        conductoresSeparados: ant.conductoresSeparados,
        usarAfinacionTermica: ant.usarAfinacionTermica,
        temperaturaAmbienteAfinacionC: ant.temperaturaAmbienteAfinacionC,
        corrienteMaxAdmisibleA: ant.corrienteMaxAdmisibleA,
        tensionOrigenV: ant.tensionOrigenV,
        tensionExtremoV: ant.tensionExtremoV,
        tensionOrigenDespuesV: ant.tensionOrigenDespuesV,
        tipoAguasArriba: ant.tipoAguasArriba,
        valorAguasArriba: ant.valorAguasArriba,
        sector: ant.sector,
        ...parcial,
      }),
    );
  }

  /** Cambia entre monofásico (220 V), trifásico (380 V) y corriente continua (24 V por defecto). */
  cambiarSistema(sistema: SistemaCaidaTension): void {
    const ant = this.estado.obtener();
    const tensionNominalV = sistema === 'trifasico' ? 380 : sistema === 'continua' ? 24 : 220;
    const tensionOrigenV =
      sistema === 'trifasico' && (ant.tensionOrigenV === 220 || ant.tensionOrigenV === 24)
        ? 380
        : sistema === 'monofasico' && (ant.tensionOrigenV === 380 || ant.tensionOrigenV === 24)
          ? 220
          : sistema === 'continua' && (ant.tensionOrigenV === 220 || ant.tensionOrigenV === 380)
            ? 24
            : ant.tensionOrigenV;
    const tensionExtremoV =
      sistema === 'trifasico' && (ant.tensionExtremoV === 215 || ant.tensionExtremoV === 23)
        ? 372
        : sistema === 'monofasico' && (ant.tensionExtremoV === 372 || ant.tensionExtremoV === 23)
          ? 215
          : sistema === 'continua' && (ant.tensionExtremoV === 215 || ant.tensionExtremoV === 372)
            ? 23
            : ant.tensionExtremoV;
    this.actualizar({
      sistema,
      tensionNominalV,
      tensionOrigenV,
      tensionExtremoV,
      ...(sistema === 'continua' ? { cosPhi: 1 } : {}),
    });
  }

  /** Adopta en un toque la sección normalizada y paralelismo `n` sugeridos por IEC 60364-5-52. */
  aplicarSeccionRecomendada(): void {
    const dim = this.estado.obtener().resultado.dimensionamiento;
    const seccionFinal = dim.afinacionTermica?.permiteReducirSeccion
      ? dim.afinacionTermica.seccionNormalizadaMm2
      : dim.seccionNormalizadaMm2;
    this.actualizar({
      seccionMm2: seccionFinal,
      conductoresPorFase: dim.conductoresPorFase,
    });
  }

  /** Recalcula ante cambios externos de constantes de material, umbrales o tablas AEA. */
  refrescar(): void {
    this.actualizar({});
  }
}
