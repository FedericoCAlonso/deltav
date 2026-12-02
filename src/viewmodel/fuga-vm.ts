import {
  evaluarAislacionMegohmetro,
  evaluarFugaPinza,
  evaluarPruebaDiferencial,
  type FondoEscalaMegohmetroMohm,
  type LecturaAislacionPar,
  type ResultadoAislacionMegohmetro,
  type ResultadoFugaPinza,
  type ResultadoMedioIn,
  type ResultadoPruebaDiferencial,
  type SensibilidadDiferencialMa,
  type TensionEnsayoMegohmetroV,
  type TipoTemporalDiferencial,
} from '../model/modulos/fuga-aislacion/calculo-fuga.js';
import { EstadoObservable } from './observable.js';

/**
 * Sub-herramienta activa dentro de la pantalla Fuga, Megóhmetro y Diferencial.
 */
export type SubmodoFuga = 'pinza' | 'megohmetro' | 'diferencial';

/**
 * Estado observable de la pantalla directa de Fuga, Aislación y Probador de Diferenciales.
 */
export interface EstadoFugaVm {
  /** Sub-modo activo: pinza en vivo (mA), megóhmetro sin tensión (MΩ) o diferencial (ms/mA). */
  readonly submodo: SubmodoFuga;
  /** Nombre corto del circuito, tablero o artefacto bajo ensayo. */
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
  /** Fondo de escala configurable del megóhmetro (200, 500, 1000 o 2000 MΩ). */
  readonly fondoEscalaMohm: FondoEscalaMegohmetroMohm;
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
  /** Tipo temporal del diferencial ensayado (`general` o `selectivo_s`). */
  readonly tipoTemporalDiferencial: TipoTemporalDiferencial;
  /** Resultado del ensayo de no-disparo a `0,5 × IΔn`. */
  readonly pruebaMedioIn: ResultadoMedioIn;
  /** Tiempo de disparo medido a `1 × IΔn` a `0°` (ms), o null. */
  readonly tiempo1x0Ms: number | null;
  /** Tiempo de disparo medido a `1 × IΔn` a `180°` (ms), o null. */
  readonly tiempo1x180Ms: number | null;
  /** Tiempo de disparo medido a `5 × IΔn` (ms), o null. */
  readonly tiempo5xMs: number | null;
  /** Corriente de disparo medida en ensayo de rampa (mA), o null. */
  readonly corrienteRampaMa: number | null;
  /** Indica si el usuario confirmó los límites de tiempos frente a AEA 90364 / SRT 900/15. */
  readonly limitesDiferencialVerificados: boolean;
  /** Resultado calculado del ensayo de interruptor diferencial. */
  readonly resultadoDiferencial: ResultadoPruebaDiferencial;
}

/** Campos editables de la pantalla Fuga / Megóhmetro / Diferencial. */
type CamposFugaEditables = Omit<
  EstadoFugaVm,
  'resultadoPinza' | 'resultadoMegohmetro' | 'resultadoDiferencial'
>;

/**
 * ViewModel de Fuga, Aislación y Probador de Diferenciales, 100 % libre de DOM.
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
      fondoEscalaMohm: 200,
      lineaTierra: null,
      neutroTierra: null,
      lineaNeutro: null,
      referenciaMinimaMohm: 1.0,
      referenciaVerificadaUsuario: false,
      tipoTemporalDiferencial: 'general',
      pruebaMedioIn: 'no_ensayado',
      tiempo1x0Ms: null,
      tiempo1x180Ms: null,
      tiempo5xMs: null,
      corrienteRampaMa: null,
      limitesDiferencialVerificados: false,
    };
    this.estado = new EstadoObservable<EstadoFugaVm>(this.recalcular(base));
  }

  /** Recalcula los resultados de pinza, megóhmetro y probador de diferenciales. */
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
    const resultadoDiferencial = evaluarPruebaDiferencial({
      sensibilidadMa: datos.sensibilidadMa,
      tipoTemporal: datos.tipoTemporalDiferencial,
      pruebaMedioIn: datos.pruebaMedioIn,
      tiempo1x0Ms: datos.tiempo1x0Ms,
      tiempo1x180Ms: datos.tiempo1x180Ms,
      tiempo5xMs: datos.tiempo5xMs,
      corrienteRampaMa: datos.corrienteRampaMa,
      limitesVerificadosUsuario: datos.limitesDiferencialVerificados,
    });
    return {
      ...datos,
      resultadoPinza,
      resultadoMegohmetro,
      resultadoDiferencial,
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
        fondoEscalaMohm: ant.fondoEscalaMohm,
        lineaTierra: ant.lineaTierra,
        neutroTierra: ant.neutroTierra,
        lineaNeutro: ant.lineaNeutro,
        referenciaMinimaMohm: ant.referenciaMinimaMohm,
        referenciaVerificadaUsuario: ant.referenciaVerificadaUsuario,
        tipoTemporalDiferencial: ant.tipoTemporalDiferencial,
        pruebaMedioIn: ant.pruebaMedioIn,
        tiempo1x0Ms: ant.tiempo1x0Ms,
        tiempo1x180Ms: ant.tiempo1x180Ms,
        tiempo5xMs: ant.tiempo5xMs,
        corrienteRampaMa: ant.corrienteRampaMa,
        limitesDiferencialVerificados: ant.limitesDiferencialVerificados,
        ...parcial,
      }),
    );
  }

  /** Carga una lectura en MΩ (o marca fondo de escala configurado) para un par de megóhmetro. */
  establecerLecturaMegohmetro(
    par: 'lineaTierra' | 'neutroTierra' | 'lineaNeutro',
    lectura: LecturaAislacionPar | null,
  ): void {
    this.actualizar({ [par]: lectura });
  }

  /** Limpia las lecturas cargadas del ensayo de diferencial para iniciar una nueva prueba. */
  limpiarEnsayoDiferencial(): void {
    this.actualizar({
      pruebaMedioIn: 'no_ensayado',
      tiempo1x0Ms: null,
      tiempo1x180Ms: null,
      tiempo5xMs: null,
      corrienteRampaMa: null,
    });
  }
}
