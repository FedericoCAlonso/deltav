import type { MaterialConductor } from '../model/core/tipos.js';
import type { TipoAislamiento } from '../model/modulos/caida-tension/norma-iec60364.js';
import type {
  EstadoVerificacionTabla,
  TablaNormativaVersionada,
} from '../model/modulos/lazo-caida/tablas.js';
import {
  evaluarBalanceTrifasicoYNeutro,
  evaluarCoordinacionCableItm,
  evaluarTermografiaBornera,
  type CurvaMagneticaItm,
  type ResultadoBalanceTrifasico,
  type ResultadoCoordinacionItm,
  type ResultadoTermografia,
} from '../model/modulos/tablero-protecciones/calculo-tablero.js';
import { EstadoObservable } from './observable.js';

/**
 * Submodo activo dentro de la 4ª calculadora «Tablero e I_z».
 */
export type SubmodoTablero = 'cable_itm' | 'balance_kvar' | 'termografia';

/**
 * Preset de ampacidad cargado por el usuario en Ajustes → Tablas AEA (`ampacidades-referencia`).
 */
export interface PresetAmpacidadAea {
  readonly clave: string;
  readonly etiqueta: string;
  readonly amperios: number;
  readonly estadoTabla: EstadoVerificacionTabla;
}

/**
 * Estado observable de la pantalla «Tablero e I_z» (Coordinación ITM/Corto, Balance/kVAr y Térmica ΔT).
 */
export interface EstadoTableroVm {
  /** Submodo activo. */
  readonly submodo: SubmodoTablero;
  /** Nombre corto del tablero o circuito para el informe. */
  readonly sector: string;
  // --- Cable e ITM (I_z, curvas B/C/D, cortocircuito) ---
  readonly material: MaterialConductor;
  readonly aislamiento: TipoAislamiento;
  readonly seccionMm2: number;
  readonly conductoresPorFase: number;
  readonly corrienteProyectoIbA: number;
  readonly ampacidadBaseIz0A: number;
  readonly iz0VerificadaUsuario: boolean;
  readonly factorTemperaturaKt: number;
  readonly factorAgrupamientoKa: number;
  readonly calibreItmInA: number;
  readonly curvaItm: CurvaMagneticaItm;
  readonly tensionFaseV: number;
  readonly zLazoFinLineaOhm: number | null;
  readonly presetsAmpacidadAea: readonly PresetAmpacidadAea[];
  readonly resultadoItm: ResultadoCoordinacionItm;
  // --- Balance trifásico, Neutro (3º armónico) y kVAr ---
  readonly iL1A: number;
  readonly iL2A: number;
  readonly iL3A: number;
  readonly iNeutroMedidaA: number | null;
  readonly tensionLineaV: number;
  readonly cosPhiActual: number;
  readonly cosPhiObjetivo: number;
  readonly resultadoBalance: ResultadoBalanceTrifasico;
  // --- Termografía ΔT ---
  readonly tempCalienteC: number;
  readonly tempReferenciaSanaC: number;
  readonly tempAmbienteC: number;
  readonly corrienteTermoA: number;
  readonly corrienteRefTermoA: number;
  readonly resultadoTermografia: ResultadoTermografia;
}

type CamposTableroEditables = Omit<
  EstadoTableroVm,
  'presetsAmpacidadAea' | 'resultadoItm' | 'resultadoBalance' | 'resultadoTermografia'
>;

/**
 * ViewModel de la calculadora «Tablero e I_z»: coordinación térmica/magnética/adiabática,
 * equilibrio trifásico + armónicos en neutro + kVAr y diagnóstico termográfico.
 */
export class TableroViewModel {
  /** Almacén observable del estado de tablero. */
  readonly estado: EstadoObservable<EstadoTableroVm>;

  private readonly obtenerTablaAmpacidades: () => TablaNormativaVersionada | null;

  /** Construye el ViewModel con valores típicos de un circuito de tomas / tablero en CABA/AMBA. */
  constructor(obtenerTablaAmpacidades: () => TablaNormativaVersionada | null = () => null) {
    this.obtenerTablaAmpacidades = obtenerTablaAmpacidades;

    const base: CamposTableroEditables = {
      submodo: 'cable_itm',
      sector: 'Tablero seccional',
      material: 'cobre',
      aislamiento: 'pvc_70',
      seccionMm2: 2.5,
      conductoresPorFase: 1,
      corrienteProyectoIbA: 12,
      ampacidadBaseIz0A: 21,
      iz0VerificadaUsuario: false,
      factorTemperaturaKt: 1.0,
      factorAgrupamientoKa: 1.0,
      calibreItmInA: 16,
      curvaItm: 'C',
      tensionFaseV: 220,
      zLazoFinLineaOhm: null,
      iL1A: 18,
      iL2A: 16,
      iL3A: 19,
      iNeutroMedidaA: null,
      tensionLineaV: 380,
      cosPhiActual: 0.82,
      cosPhiObjetivo: 0.95,
      tempCalienteC: 48,
      tempReferenciaSanaC: 36,
      tempAmbienteC: 25,
      corrienteTermoA: 12,
      corrienteRefTermoA: 16,
    };

    this.estado = new EstadoObservable<EstadoTableroVm>(this.recalcular(base));
  }

  /** Extrae los presets numéricos de ampacidad cargados en Ajustes → Tablas AEA. */
  private leerPresetsAmpacidad(): readonly PresetAmpacidadAea[] {
    const tabla = this.obtenerTablaAmpacidades();
    if (!tabla) return [];
    const lista: PresetAmpacidadAea[] = [];
    for (const fila of tabla.filas) {
      if (fila.valor !== null && Number.isFinite(fila.valor) && fila.valor > 0) {
        lista.push({
          clave: fila.clave,
          etiqueta: fila.etiqueta,
          amperios: fila.valor,
          estadoTabla: tabla.estado,
        });
      }
    }
    return lista;
  }

  /** Ejecuta los 3 motores puros y devuelve el nuevo estado inmutable. */
  private recalcular(datos: CamposTableroEditables): EstadoTableroVm {
    const resultadoItm = evaluarCoordinacionCableItm({
      material: datos.material,
      aislamiento: datos.aislamiento,
      seccionMm2: datos.seccionMm2,
      conductoresPorFase: datos.conductoresPorFase,
      corrienteProyectoIbA: datos.corrienteProyectoIbA,
      ampacidadBaseIz0A: datos.ampacidadBaseIz0A,
      iz0VerificadaUsuario: datos.iz0VerificadaUsuario,
      factorTemperaturaKt: datos.factorTemperaturaKt,
      factorAgrupamientoKa: datos.factorAgrupamientoKa,
      calibreItmInA: datos.calibreItmInA,
      curvaItm: datos.curvaItm,
      tensionFaseV: datos.tensionFaseV,
      zLazoFinLineaOhm: datos.zLazoFinLineaOhm,
    });

    const resultadoBalance = evaluarBalanceTrifasicoYNeutro({
      iL1A: datos.iL1A,
      iL2A: datos.iL2A,
      iL3A: datos.iL3A,
      iNeutroMedidaA: datos.iNeutroMedidaA,
      tensionLineaV: datos.tensionLineaV,
      cosPhiActual: datos.cosPhiActual,
      cosPhiObjetivo: datos.cosPhiObjetivo,
    });

    const resultadoTermografia = evaluarTermografiaBornera({
      tempCalienteC: datos.tempCalienteC,
      tempReferenciaSanaC: datos.tempReferenciaSanaC,
      tempAmbienteC: datos.tempAmbienteC,
      corrienteMedidaA: datos.corrienteTermoA,
      corrienteReferenciaA: datos.corrienteRefTermoA,
    });

    return {
      ...datos,
      presetsAmpacidadAea: this.leerPresetsAmpacidad(),
      resultadoItm,
      resultadoBalance,
      resultadoTermografia,
    };
  }

  /** Actualiza parcialmente los parámetros y recalcula al instante. */
  actualizar(parcial: Partial<CamposTableroEditables>): void {
    this.estado.actualizar((ant) =>
      this.recalcular({
        submodo: ant.submodo,
        sector: ant.sector,
        material: ant.material,
        aislamiento: ant.aislamiento,
        seccionMm2: ant.seccionMm2,
        conductoresPorFase: ant.conductoresPorFase,
        corrienteProyectoIbA: ant.corrienteProyectoIbA,
        ampacidadBaseIz0A: ant.ampacidadBaseIz0A,
        iz0VerificadaUsuario: ant.iz0VerificadaUsuario,
        factorTemperaturaKt: ant.factorTemperaturaKt,
        factorAgrupamientoKa: ant.factorAgrupamientoKa,
        calibreItmInA: ant.calibreItmInA,
        curvaItm: ant.curvaItm,
        tensionFaseV: ant.tensionFaseV,
        zLazoFinLineaOhm: ant.zLazoFinLineaOhm,
        iL1A: ant.iL1A,
        iL2A: ant.iL2A,
        iL3A: ant.iL3A,
        iNeutroMedidaA: ant.iNeutroMedidaA,
        tensionLineaV: ant.tensionLineaV,
        cosPhiActual: ant.cosPhiActual,
        cosPhiObjetivo: ant.cosPhiObjetivo,
        tempCalienteC: ant.tempCalienteC,
        tempReferenciaSanaC: ant.tempReferenciaSanaC,
        tempAmbienteC: ant.tempAmbienteC,
        corrienteTermoA: ant.corrienteTermoA,
        corrienteRefTermoA: ant.corrienteRefTermoA,
        ...parcial,
      }),
    );
  }

  /** Pre-carga datos desde Caída ΔV para verificar I_z / ITM en 1 toque. */
  cargarDesdeCaida(datos: {
    readonly material: MaterialConductor;
    readonly aislamiento: TipoAislamiento;
    readonly seccionMm2: number;
    readonly conductoresPorFase: number;
    readonly corrienteA: number;
    readonly sector: string;
  }): void {
    this.actualizar({
      submodo: 'cable_itm',
      material: datos.material,
      aislamiento: datos.aislamiento,
      seccionMm2: datos.seccionMm2,
      conductoresPorFase: datos.conductoresPorFase,
      corrienteProyectoIbA: Number(datos.corrienteA.toFixed(1)),
      sector: datos.sector,
    });
  }

  /** Recalcula ante cambios externos en tablas normativas AEA. */
  refrescar(): void {
    this.actualizar({});
  }
}
