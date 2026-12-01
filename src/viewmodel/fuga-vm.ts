import {
  evaluarAislacionMegohmetro,
  evaluarFugaPinza,
  type LecturaAislacionPar,
  type ResultadoAislacionMegohmetro,
  type ResultadoFugaPinza,
  type SensibilidadDiferencialMa,
  type TensionEnsayoMegohmetroV,
} from '../model/modulos/fuga-aislacion/calculo-fuga.js';
import { EstadoObservable } from './observable.js';

/**
 * Sub-herramienta activa dentro de la pantalla Fuga / Megóhmetro.
 */
export type SubmodoFuga = 'pinza' | 'megohmetro';

/**
 * Estado observable de la pantalla directa de Fuga y Aislación.
 */
export interface EstadoFugaVm {
  /** Sub-modo activo: pinza en vivo (mA) o megóhmetro sin tensión (MΩ). */
  readonly submodo: SubmodoFuga;
  /** Nombre corto del circuito o artefacto bajo ensayo. */
  readonly sector: string;
  /** Sensibilidad nominal del diferencial en mA. */
  readonly sensibilidadMa: SensibilidadDiferencialMa;
  /** Toma directa abrazando vivos o resta de I_L e I_N. */
  readonly modoPinza: 'directa' | 'resta';
  /** Fuga medida abrazando fase y neutro juntos (mA). */
  readonly fugaDirectaMa: number;
  /** Corriente de fase en amperios (modo resta). */
  readonly corrienteFaseA: number;
  /** Corriente de neutro en amperios (modo resta). */
  readonly corrienteNeutroA: number;
  /** Resultado calculado en vivo para pinza. */
  readonly resultadoPinza: ResultadoFugaPinza;
  /** Tensión continua de ensayo en megóhmetro (250, 500 o 1000 V). */
  readonly tensionEnsayoV: TensionEnsayoMegohmetroV;
  /** Lectura L–PE en MΩ (o null). */
  readonly lineaTierra: LecturaAislacionPar | null;
  /** Lectura N–PE en MΩ (o null). */
  readonly neutroTierra: LecturaAislacionPar | null;
  /** Lectura L–N en MΩ (o null). */
  readonly lineaNeutro: LecturaAislacionPar | null;
  /** Referencia mínima editable en MΩ (nace «a verificar según AEA 90364»). */
  readonly referenciaMinimaMohm: number;
  /** Indica si el usuario confirmó la referencia contra su ejemplar AEA 90364. */
  readonly referenciaVerificadaUsuario: boolean;
  /** Resultado calculado para megóhmetro. */
  readonly resultadoMegohmetro: ResultadoAislacionMegohmetro;
}

/** Campos editables de la pantalla Fuga / Megóhmetro. */
type CamposFugaEditables = Omit<EstadoFugaVm, 'resultadoPinza' | 'resultadoMegohmetro'>;

/**
 * ViewModel de Fuga y Aislación (Pinza en vivo + Megóhmetro sin tensión), 100 % libre de DOM.
 */
export class FugaViewModel {
  /** Almacén observable. */
  readonly estado: EstadoObservable<EstadoFugaVm>;

  /** Construye el ViewModel con valores típicos de diferencial 30 mA y ensayo 500 V. */
  constructor() {
    const base: CamposFugaEditables = {
      submodo: 'pinza',
      sector: 'Circuito tomas',
      sensibilidadMa: 30,
      modoPinza: 'directa',
      fugaDirectaMa: 4.5,
      corrienteFaseA: 8.2,
      corrienteNeutroA: 8.2,
      tensionEnsayoV: 500,
      lineaTierra: null,
      neutroTierra: null,
      lineaNeutro: null,
      referenciaMinimaMohm: 1.0,
      referenciaVerificadaUsuario: false,
    };
    this.estado = new EstadoObservable<EstadoFugaVm>(this.recalcular(base));
  }

  /** Recalcula los resultados de pinza y megóhmetro. */
  private recalcular(datos: CamposFugaEditables): EstadoFugaVm {
    const resultadoPinza = evaluarFugaPinza({
      sensibilidadMa: datos.sensibilidadMa,
      modoPinza: datos.modoPinza,
      fugaDirectaMa: datos.fugaDirectaMa,
      corrienteFaseA: datos.corrienteFaseA,
      corrienteNeutroA: datos.corrienteNeutroA,
    });
    const resultadoMegohmetro = evaluarAislacionMegohmetro({
      tensionEnsayoV: datos.tensionEnsayoV,
      lineaTierra: datos.lineaTierra,
      neutroTierra: datos.neutroTierra,
      lineaNeutro: datos.lineaNeutro,
      referenciaMinimaMohm: datos.referenciaMinimaMohm,
      referenciaVerificadaUsuario: datos.referenciaVerificadaUsuario,
    });
    return {
      ...datos,
      resultadoPinza,
      resultadoMegohmetro,
    };
  }

  /** Actualiza parcialmente los parámetros y recalcula al instante. */
  actualizar(parcial: Partial<CamposFugaEditables>): void {
    this.estado.actualizar((ant) =>
      this.recalcular({
        submodo: ant.submodo,
        sector: ant.sector,
        sensibilidadMa: ant.sensibilidadMa,
        modoPinza: ant.modoPinza,
        fugaDirectaMa: ant.fugaDirectaMa,
        corrienteFaseA: ant.corrienteFaseA,
        corrienteNeutroA: ant.corrienteNeutroA,
        tensionEnsayoV: ant.tensionEnsayoV,
        lineaTierra: ant.lineaTierra,
        neutroTierra: ant.neutroTierra,
        lineaNeutro: ant.lineaNeutro,
        referenciaMinimaMohm: ant.referenciaMinimaMohm,
        referenciaVerificadaUsuario: ant.referenciaVerificadaUsuario,
        ...parcial,
      }),
    );
  }

  /** Carga una lectura en MΩ (o marca fondo de escala > 200 MΩ) para un par de megóhmetro. */
  establecerLecturaMegohmetro(
    par: 'lineaTierra' | 'neutroTierra' | 'lineaNeutro',
    lectura: LecturaAislacionPar | null,
  ): void {
    this.actualizar({ [par]: lectura });
  }
}
