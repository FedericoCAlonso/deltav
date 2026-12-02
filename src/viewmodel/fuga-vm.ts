import {
  evaluarAislacionMegohmetro,
  evaluarFugaPinza,
  evaluarPruebaDiferencial,
  type ClaseDiferencial,
  type FondoEscalaMegohmetroMohm,
  type FormaOndaEnsayoRcd,
  type LecturaAislacionPar,
  type ResultadoAislacionMegohmetro,
  type ResultadoBotonTest,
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
  /** Clase de forma de onda del diferencial (`AC`, `A`, `F`, `B`). */
  readonly claseDiferencial: ClaseDiferencial;
  /** Forma de onda aplicada en el ensayo (`ca_senoidal` o `cc_pulsante`). */
  readonly formaOndaEnsayo: FormaOndaEnsayoRcd;
  /** Prueba mecánica del botón Test en el frente del ID. */
  readonly botonTest: ResultadoBotonTest;
  /** Tensión de contacto `U_f` medida durante el ensayo (V), o null. */
  readonly tensionContactoUfV: number | null;
  /** Tensión límite de contacto `U_L` (`24 V` húmedo/obra o `50 V` seco). */
  readonly tensionLimiteContactoV: 24 | 50;
  /** Resultado del ensayo de no-disparo a `0,5 × IΔn` (o `0,35 × IΔn` en pulsante). */
  readonly pruebaMedioIn: ResultadoMedioIn;
  /** Tiempo de disparo medido a `1 × IΔn` a `0°` (ms), o null. */
  readonly tiempo1x0Ms: number | null;
  /** Tiempo de disparo medido a `1 × IΔn` a `180°` (ms), o null. */
  readonly tiempo1x180Ms: number | null;
  /** Tiempo de disparo medido a `2 × IΔn` (ms), o null. */
  readonly tiempo2xMs: number | null;
  /** Tiempo de disparo medido a `5 × IΔn` a `0°` (ms), o null. */
  readonly tiempo5xMs: number | null;
  /** Tiempo de disparo medido a `5 × IΔn` a `180°` (ms), o null. */
  readonly tiempo5x180Ms: number | null;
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
      claseDiferencial: 'AC',
      formaOndaEnsayo: 'ca_senoidal',
      botonTest: 'no_ensayado',
      tensionContactoUfV: null,
      tensionLimiteContactoV: 24,
      pruebaMedioIn: 'no_ensayado',
      tiempo1x0Ms: null,
      tiempo1x180Ms: null,
      tiempo2xMs: null,
      tiempo5xMs: null,
      tiempo5x180Ms: null,
      corrienteRampaMa: null,
      limitesDiferencialVerificados: false,
    };
    this.estado = new EstadoObservable<EstadoFugaVm>(this.recalcular(base));
  }

  /** Recalcula los resultados de pinza, megóhmetro y probador de diferenciales. */
  private recalcular(datos: CamposFugaEditables): EstadoFugaVm {
    const formaOndaEfectiva: FormaOndaEnsayoRcd =
      datos.claseDiferencial === 'AC' ? 'ca_senoidal' : datos.formaOndaEnsayo;
    const normalizados: CamposFugaEditables = {
      ...datos,
      formaOndaEnsayo: formaOndaEfectiva,
    };

    const resultadoPinza = evaluarFugaPinza({
      sensibilidadMa: normalizados.sensibilidadMa,
      modoPinza: normalizados.modoPinza,
      fugaDirectaMa: normalizados.fugaDirectaMa,
      corrienteFaseA: normalizados.corrienteFaseA,
      corrienteNeutroA: normalizados.corrienteNeutroA,
    });
    const resultadoMegohmetro = evaluarAislacionMegohmetro({
      tensionEnsayoV: normalizados.tensionEnsayoV,
      lineaTierra: normalizados.lineaTierra,
      neutroTierra: normalizados.neutroTierra,
      lineaNeutro: normalizados.lineaNeutro,
      referenciaMinimaMohm: normalizados.referenciaMinimaMohm,
      referenciaVerificadaUsuario: normalizados.referenciaVerificadaUsuario,
    });
    const resultadoDiferencial = evaluarPruebaDiferencial({
      sensibilidadMa: normalizados.sensibilidadMa,
      tipoTemporal: normalizados.tipoTemporalDiferencial,
      claseDiferencial: normalizados.claseDiferencial,
      formaOndaEnsayo: normalizados.formaOndaEnsayo,
      botonTest: normalizados.botonTest,
      tensionContactoUfV: normalizados.tensionContactoUfV,
      tensionLimiteContactoV: normalizados.tensionLimiteContactoV,
      pruebaMedioIn: normalizados.pruebaMedioIn,
      tiempo1x0Ms: normalizados.tiempo1x0Ms,
      tiempo1x180Ms: normalizados.tiempo1x180Ms,
      tiempo2xMs: normalizados.tiempo2xMs,
      tiempo5xMs: normalizados.tiempo5xMs,
      tiempo5x180Ms: normalizados.tiempo5x180Ms,
      corrienteRampaMa: normalizados.corrienteRampaMa,
      limitesVerificadosUsuario: normalizados.limitesDiferencialVerificados,
    });
    return {
      ...normalizados,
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
        claseDiferencial: ant.claseDiferencial,
        formaOndaEnsayo: ant.formaOndaEnsayo,
        botonTest: ant.botonTest,
        tensionContactoUfV: ant.tensionContactoUfV,
        tensionLimiteContactoV: ant.tensionLimiteContactoV,
        pruebaMedioIn: ant.pruebaMedioIn,
        tiempo1x0Ms: ant.tiempo1x0Ms,
        tiempo1x180Ms: ant.tiempo1x180Ms,
        tiempo2xMs: ant.tiempo2xMs,
        tiempo5xMs: ant.tiempo5xMs,
        tiempo5x180Ms: ant.tiempo5x180Ms,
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

  /** Limpia todas las lecturas del ensayo de diferencial para iniciar una nueva prueba. */
  limpiarEnsayoDiferencial(): void {
    this.actualizar({
      botonTest: 'no_ensayado',
      tensionContactoUfV: null,
      pruebaMedioIn: 'no_ensayado',
      tiempo1x0Ms: null,
      tiempo1x180Ms: null,
      tiempo2xMs: null,
      tiempo5xMs: null,
      tiempo5x180Ms: null,
      corrienteRampaMa: null,
    });
  }
}
