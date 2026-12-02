import type { MaterialConductor } from '../model/core/tipos.js';
import type { TipoAislamiento } from '../model/modulos/caida-tension/norma-iec60364.js';
import type {
  EstadoVerificacionTabla,
  TablaNormativaVersionada,
} from '../model/modulos/lazo-caida/tablas.js';
import {
  calcularFactorAgrupamientoKa,
  calcularFactorSueloKs,
  calcularFactorTemperaturaKt,
  obtenerAmpacidadBaseIec60364,
  obtenerInfoMetodoInstalacion,
  type ConductoresCargados,
  type MetodoInstalacionIec,
} from '../model/modulos/tablero-protecciones/ampacidad-iec60364.js';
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
  // --- Cable, tendido e ITM (I_z, métodos IEC 60364-5-52, curvas B/C/D, cortocircuito) ---
  readonly metodoInstalacion: MetodoInstalacionIec;
  readonly material: MaterialConductor;
  readonly aislamiento: TipoAislamiento;
  readonly conductoresCargados: ConductoresCargados;
  readonly seccionMm2: number;
  readonly conductoresPorFase: number;
  readonly tempAmbienteDisenoC: number;
  readonly circuitosAgrupados: number;
  readonly resistividadTerrenoKmPorW: number;
  readonly origenIz0: 'iec_auto' | 'manual_usuario';
  readonly notaOrigenIz0: string;
  readonly corrienteProyectoIbA: number;
  readonly ampacidadBaseIz0A: number;
  readonly iz0VerificadaUsuario: boolean;
  readonly factorTemperaturaKt: number;
  readonly factorAgrupamientoKa: number;
  readonly factorSueloKs: number;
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
 * ViewModel de la calculadora «Tablero e I_z»: ampacidad según método constructivo
 * (IEC 60364-5-52 / AEA 90364), coordinación térmica/magnética/adiabática, equilibrio
 * trifásico + armónicos en neutro + kVAr y diagnóstico termográfico.
 */
export class TableroViewModel {
  /** Almacén observable del estado de tablero. */
  readonly estado: EstadoObservable<EstadoTableroVm>;

  private readonly obtenerTablaAmpacidades: () => TablaNormativaVersionada | null;

  /** Construye el ViewModel con valores típicos de circuito B1 2,5 mm² Cu PVC a 40 °C (AEA). */
  constructor(obtenerTablaAmpacidades: () => TablaNormativaVersionada | null = () => null) {
    this.obtenerTablaAmpacidades = obtenerTablaAmpacidades;

    const izInicial = obtenerAmpacidadBaseIec60364({
      metodo: 'B1',
      material: 'cobre',
      aislamiento: 'pvc_70',
      conductoresCargados: 2,
      seccionMm2: 2.5,
    });
    const ktInicial = calcularFactorTemperaturaKt({
      aislamiento: 'pvc_70',
      tempAmbienteC: 40,
      esEnterrado: false,
    });

    const base: CamposTableroEditables = {
      submodo: 'cable_itm',
      sector: 'Tablero seccional',
      metodoInstalacion: 'B1',
      material: 'cobre',
      aislamiento: 'pvc_70',
      conductoresCargados: 2,
      seccionMm2: 2.5,
      conductoresPorFase: 1,
      tempAmbienteDisenoC: 40,
      circuitosAgrupados: 1,
      resistividadTerrenoKmPorW: 2.5,
      origenIz0: 'iec_auto',
      notaOrigenIz0: izInicial.notaOrigen,
      corrienteProyectoIbA: 12,
      ampacidadBaseIz0A: izInicial.ampacidadBaseIz0A,
      iz0VerificadaUsuario: false,
      factorTemperaturaKt: ktInicial,
      factorAgrupamientoKa: 1.0,
      factorSueloKs: 1.0,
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
    const infoMetodo = obtenerInfoMetodoInstalacion(datos.metodoInstalacion);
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
      factorSueloKs: infoMetodo.esEnterrado ? datos.factorSueloKs : 1.0,
      metodoInstalacionEtiqueta: `${datos.metodoInstalacion}, ${datos.conductoresCargados} cond.`,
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

  /**
   * Actualiza parcialmente los parámetros y recalcula automáticamente `I_z0`, `k_t`, `k_a` y `k_s`
   * cuando cambian parámetros constructivos, respetando ediciones manuales explícitas del usuario.
   */
  actualizar(parcial: Partial<CamposTableroEditables>): void {
    this.estado.actualizar((ant) => {
      const metodoAnteriorInfo = obtenerInfoMetodoInstalacion(ant.metodoInstalacion);
      const nuevoMetodo = parcial.metodoInstalacion ?? ant.metodoInstalacion;
      const metodoNuevoInfo = obtenerInfoMetodoInstalacion(nuevoMetodo);
      const cambioTipoMedio = metodoAnteriorInfo.esEnterrado !== metodoNuevoInfo.esEnterrado;

      const nuevoMaterial = parcial.material ?? ant.material;
      const nuevoAislamiento = parcial.aislamiento ?? ant.aislamiento;
      const nuevosCargados = parcial.conductoresCargados ?? ant.conductoresCargados;
      const nuevaSeccion = parcial.seccionMm2 ?? ant.seccionMm2;

      const cambioConstructivo =
        parcial.metodoInstalacion !== undefined ||
        parcial.material !== undefined ||
        parcial.aislamiento !== undefined ||
        parcial.conductoresCargados !== undefined ||
        parcial.seccionMm2 !== undefined;

      // Temperatura de diseño: si cruzó entre aire y enterrado y no vino explícita, adopta 40 °C / 25 °C
      const nuevaTempAmb =
        parcial.tempAmbienteDisenoC !== undefined
          ? parcial.tempAmbienteDisenoC
          : cambioTipoMedio
            ? metodoNuevoInfo.tempDisenoSugeridaAeaC
            : ant.tempAmbienteDisenoC;

      const nuevosCircuitos = parcial.circuitosAgrupados ?? ant.circuitosAgrupados;
      const nuevaResistividad = parcial.resistividadTerrenoKmPorW ?? ant.resistividadTerrenoKmPorW;

      let ampacidadBaseIz0A = ant.ampacidadBaseIz0A;
      let iz0VerificadaUsuario = ant.iz0VerificadaUsuario;
      let origenIz0: 'iec_auto' | 'manual_usuario' = ant.origenIz0;
      let notaOrigenIz0 = ant.notaOrigenIz0;

      if (parcial.ampacidadBaseIz0A !== undefined) {
        ampacidadBaseIz0A = parcial.ampacidadBaseIz0A;
        iz0VerificadaUsuario = parcial.iz0VerificadaUsuario ?? true;
        origenIz0 = parcial.origenIz0 ?? 'manual_usuario';
        notaOrigenIz0 =
          parcial.notaOrigenIz0 ??
          (iz0VerificadaUsuario ? 'Valor confirmado manualmente (AEA 90364)' : ant.notaOrigenIz0);
      } else if (cambioConstructivo) {
        const auto = obtenerAmpacidadBaseIec60364({
          metodo: nuevoMetodo,
          material: nuevoMaterial,
          aislamiento: nuevoAislamiento,
          conductoresCargados: nuevosCargados,
          seccionMm2: nuevaSeccion,
        });
        ampacidadBaseIz0A = auto.ampacidadBaseIz0A;
        iz0VerificadaUsuario = false;
        origenIz0 = 'iec_auto';
        notaOrigenIz0 = auto.notaOrigen;
      }

      const factorTemperaturaKt =
        parcial.factorTemperaturaKt !== undefined
          ? parcial.factorTemperaturaKt
          : parcial.tempAmbienteDisenoC !== undefined ||
              parcial.aislamiento !== undefined ||
              cambioTipoMedio
            ? calcularFactorTemperaturaKt({
                aislamiento: nuevoAislamiento,
                tempAmbienteC: nuevaTempAmb,
                esEnterrado: metodoNuevoInfo.esEnterrado,
              })
            : ant.factorTemperaturaKt;

      const factorAgrupamientoKa =
        parcial.factorAgrupamientoKa !== undefined
          ? parcial.factorAgrupamientoKa
          : parcial.circuitosAgrupados !== undefined
            ? calcularFactorAgrupamientoKa(nuevosCircuitos)
            : ant.factorAgrupamientoKa;

      const factorSueloKs =
        parcial.factorSueloKs !== undefined
          ? parcial.factorSueloKs
          : parcial.resistividadTerrenoKmPorW !== undefined || cambioTipoMedio
            ? calcularFactorSueloKs(nuevaResistividad, metodoNuevoInfo.esEnterrado)
            : ant.factorSueloKs;

      return this.recalcular({
        submodo: parcial.submodo ?? ant.submodo,
        sector: parcial.sector ?? ant.sector,
        metodoInstalacion: nuevoMetodo,
        material: nuevoMaterial,
        aislamiento: nuevoAislamiento,
        conductoresCargados: nuevosCargados,
        seccionMm2: nuevaSeccion,
        conductoresPorFase: parcial.conductoresPorFase ?? ant.conductoresPorFase,
        tempAmbienteDisenoC: nuevaTempAmb,
        circuitosAgrupados: nuevosCircuitos,
        resistividadTerrenoKmPorW: nuevaResistividad,
        origenIz0,
        notaOrigenIz0,
        corrienteProyectoIbA: parcial.corrienteProyectoIbA ?? ant.corrienteProyectoIbA,
        ampacidadBaseIz0A,
        iz0VerificadaUsuario,
        factorTemperaturaKt,
        factorAgrupamientoKa,
        factorSueloKs,
        calibreItmInA: parcial.calibreItmInA ?? ant.calibreItmInA,
        curvaItm: parcial.curvaItm ?? ant.curvaItm,
        tensionFaseV: parcial.tensionFaseV ?? ant.tensionFaseV,
        zLazoFinLineaOhm:
          parcial.zLazoFinLineaOhm !== undefined ? parcial.zLazoFinLineaOhm : ant.zLazoFinLineaOhm,
        iL1A: parcial.iL1A ?? ant.iL1A,
        iL2A: parcial.iL2A ?? ant.iL2A,
        iL3A: parcial.iL3A ?? ant.iL3A,
        iNeutroMedidaA:
          parcial.iNeutroMedidaA !== undefined ? parcial.iNeutroMedidaA : ant.iNeutroMedidaA,
        tensionLineaV: parcial.tensionLineaV ?? ant.tensionLineaV,
        cosPhiActual: parcial.cosPhiActual ?? ant.cosPhiActual,
        cosPhiObjetivo: parcial.cosPhiObjetivo ?? ant.cosPhiObjetivo,
        tempCalienteC: parcial.tempCalienteC ?? ant.tempCalienteC,
        tempReferenciaSanaC: parcial.tempReferenciaSanaC ?? ant.tempReferenciaSanaC,
        tempAmbienteC: parcial.tempAmbienteC ?? ant.tempAmbienteC,
        corrienteTermoA: parcial.corrienteTermoA ?? ant.corrienteTermoA,
        corrienteRefTermoA: parcial.corrienteRefTermoA ?? ant.corrienteRefTermoA,
      });
    });
  }

  /** Pre-carga datos desde Caída ΔV para verificar I_z / ITM en 1 toque. */
  cargarDesdeCaida(datos: {
    readonly material: MaterialConductor;
    readonly aislamiento: TipoAislamiento;
    readonly seccionMm2: number;
    readonly conductoresPorFase: number;
    readonly conductoresCargados?: ConductoresCargados;
    readonly corrienteA: number;
    readonly sector: string;
  }): void {
    this.actualizar({
      submodo: 'cable_itm',
      material: datos.material,
      aislamiento: datos.aislamiento,
      seccionMm2: datos.seccionMm2,
      conductoresPorFase: datos.conductoresPorFase,
      ...(datos.conductoresCargados !== undefined
        ? { conductoresCargados: datos.conductoresCargados }
        : {}),
      corrienteProyectoIbA: Number(datos.corrienteA.toFixed(1)),
      sector: datos.sector,
    });
  }

  /** Recalcula ante cambios externos en tablas normativas AEA. */
  refrescar(): void {
    this.actualizar({});
  }
}
