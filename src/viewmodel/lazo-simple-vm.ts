import { centroIntervalo, semiAnchoIntervalo, type Intervalo } from '../model/core/intervalo.js';
import {
  etiquetaParConductores,
  type ConstantesMaterial,
  type EntradaTransparencia,
  type IdConductor,
  type MaterialConductor,
  type ParConductores,
  type SistemaElectrico,
  type UmbralesDecision,
} from '../model/core/tipos.js';
import {
  calcularCircuitoEsperado,
  resistenciaEsperadaConductor,
  resistenciaEsperadaPar,
  seccionDeConductor,
} from '../model/modulos/lazo-caida/circuito.js';
import {
  analizarLinealidadRecorrido,
  estimarLargoDesdeConductores,
  evaluarRelacionTierraFase,
  evaluarSimetriaFaseNeutro,
  pendienteEsperadaLazoOhmPorM,
  type PuntoRecorrido,
  type ResultadoEstimacionLargo,
  type ResultadoLinealidadRecorrido,
  type ResultadoRelacionTierraFase,
  type ResultadoSimetriaFaseNeutro,
} from '../model/modulos/lazo-caida/coherencia.js';
import {
  despejarTriadaConductores,
  procesarMedicionPar,
  type ResultadoDespejeTriada,
  type ResultadoParMedido,
} from '../model/modulos/lazo-caida/despeje.js';
import type { PerfilInstrumento } from '../model/modulos/lazo-caida/instrumento.js';
import {
  evaluarCompatibilidad,
  type ResultadoInterpretacion,
} from '../model/modulos/lazo-caida/interpretacion.js';
import type { JuegoPuente } from '../model/modulos/lazo-caida/puentes.js';
import {
  evaluarLazoDiferencialZs,
  evaluarPatEsquemaTt,
  type InstrumentoPatTt,
  type ResultadoLazoDiferencialZs,
  type ResultadoPatTt,
  type SensibilidadTtMa,
  type TensionLimiteContactoV,
} from '../model/modulos/lazo-caida/seguridad-lazo-pat.js';
import { EstadoObservable } from './observable.js';

/**
 * Submodo principal de la pantalla «Lazo Ω»:
 * - `sin_tension`: continuidad y resistencia de lazo con circuito desenergizado (IEC 61557-4).
 * - `pat_zs`: verificación en servicio de Puesta a Tierra en esquema TT y lazo diferencial `Z_s` (IEC 61557-3 / -5).
 */
export type SubmodoLazo = 'sin_tension' | 'pat_zs';

/**
 * Tipo de verificación en servicio dentro del submodo `pat_zs`.
 */
export type TipoVerificacionZs = 'pat_tt' | 'diferencial_zs';

/**
 * Punto simple medido a lo largo del recorrido para evaluar linealidad `R(x) = R₀ + m · x`
 * y ubicar empalmes flojos o resistencia de cabecera en tablero.
 */
export interface PuntoLinealidadSimple {
  /** Identificador único del punto. */
  readonly id: string;
  /** Etiqueta de obra (p. ej. «Boca 1», «Boca 2»). */
  readonly etiqueta: string;
  /** Distancia acumulada estimada desde el tablero (m). */
  readonly distanciaM: number;
  /** Lectura cruda medida en ese punto (Ω), antes de descontar puente y cero. */
  readonly lecturaOhm: number;
}

/**
 * Estado observable de la pantalla directa «Lazo Ω» (continuidad sin tensión + PAT TT / Lazo `Z_s`).
 */
export interface EstadoLazoSimpleVm {
  /** Submodo activo: continuidad sin tensión o seguridad en servicio (`PAT / Z_s`). */
  readonly submodo: SubmodoLazo;
  /** Tipo de ensayo en servicio: PAT esquema TT o contraste diferencial `Z_boca - Z_TS`. */
  readonly tipoVerificacionZs: TipoVerificacionZs;
  /** Monofásico o trifásico. */
  readonly sistema: SistemaElectrico;
  /** Material conductor. */
  readonly material: MaterialConductor;
  /** Sección de fase y neutro (mm²). */
  readonly seccionActivosMm2: number;
  /** Sección de tierra PE (mm²); puede ser menor que los activos con aviso automático. */
  readonly seccionTierraMm2: number;
  /** Largo estimado (m). */
  readonly largoM: number;
  /** Margen de incertidumbre del largo (±m). */
  readonly margenLargoM: number;
  /** Temperatura ambiente/cable estimada durante el ensayo (°C). */
  readonly temperaturaC: number;
  /** Par de conductores seleccionado (por ejemplo Línea y Neutro, Línea 1 y Línea 2). */
  readonly parElegido: ParConductores;
  /** Identificador del puente a descontar (null para no descontar puente). */
  readonly puenteId: string | null;
  /** Lectura única medida en el par elegido (Ω), o null si todavía solo se calcula lo esperado. */
  readonly lecturaUnicaOhm: number | null;
  /** Nombre corto del sector para guardar en el informe. */
  readonly sector: string;
  /** Resistencia esperada del par seleccionado como intervalo (Ω). */
  readonly esperadoParOhm: Intervalo;
  /** Aviso automático si la tierra es de menor sección que los conductores activos. */
  readonly tierraMenorQueActivos: boolean;
  /** Resultado metrológico de la lectura única (null si aún no se cargó). */
  readonly resultadoPar: ResultadoParMedido | null;
  /** Interpretación honesta de la lectura única frente a lo esperado. */
  readonly interpretacionPar: ResultadoInterpretacion | null;
  /** Largo equivalente en metros estimado a partir de la lectura única (null si no hay lectura). */
  readonly largoEquivalenteM: number | null;
  /** Despliega el bloque opcional de 3 lecturas para separar cada conductor. */
  readonly despejeAbierto: boolean;
  /** Lectura medida entre Fase y Neutro (Ω) para el despeje opcional. */
  readonly lecturaLN: number | null;
  /** Lectura medida entre Fase y Tierra (Ω) para el despeje opcional. */
  readonly lecturaLPE: number | null;
  /** Lectura medida entre Neutro y Tierra (Ω) para el despeje opcional. */
  readonly lecturaNPE: number | null;
  /** Resultado del despeje individual (cuando se completan las 3 lecturas). */
  readonly despeje: ResultadoDespejeTriada | null;
  /** Interpretación de cada conductor despejado. */
  readonly interpretacionConductores: Readonly<
    Partial<Record<IdConductor, ResultadoInterpretacion>>
  >;
  /** Control de relación R_PE/R_F independiente del largo. */
  readonly relacionTierraFase: ResultadoRelacionTierraFase | null;
  /** Control de simetría Fase vs Neutro. */
  readonly simetriaFaseNeutro: ResultadoSimetriaFaseNeutro | null;
  /** Estimación de largo real despejada independientemente desde Fase y Neutro. */
  readonly estimacionLargo: ResultadoEstimacionLargo | null;
  /** Puntos de recorrido cargados para evaluar linealidad `R(x) = R₀ + m · x`. */
  readonly puntosLinealidad: readonly PuntoLinealidadSimple[];
  /** Resultado del análisis de linealidad (disponible con ≥ 2 puntos a distancias distintas). */
  readonly linealidad: ResultadoLinealidadRecorrido | null;
  // --- Estado de seguridad en servicio: PAT TT y Lazo diferencial Z_s ---
  /** Valor medido de puesta a tierra `R_A` o cota `Z_s(L-PE)` (Ω). */
  readonly patValorOhm: number;
  /** Instrumento usado para relevar PAT (`telurimetro_3p` o `lazo_zs_notrip`). */
  readonly patInstrumento: InstrumentoPatTt;
  /** Sensibilidad del diferencial en esquema TT (mA). */
  readonly patSensibilidadMa: SensibilidadTtMa;
  /** Tensión límite de contacto `U_L` (24 V húmedo/obra o 50 V seco). */
  readonly patTensionLimiteV: TensionLimiteContactoV;
  /** Límite local editable de puesta a tierra (Ω, a verificar AEA 90364 / SRT 900/15). */
  readonly patLimiteLocalOhm: number;
  /** Indica si el usuario confirmó el límite local de PAT contra AEA 90364 / SRT 900/15. */
  readonly patLimiteVerificado: boolean;
  /** Resultado de evaluación PAT en esquema TT. */
  readonly resultadoPatTt: ResultadoPatTt;
  /** Impedancia de lazo medida en el tablero seccional `Z_TS` (Ω). */
  readonly zsTableroOhm: number;
  /** Impedancia de lazo medida en la boca `Z_boca` (Ω). */
  readonly zsBocaOhm: number;
  /** Indica si las lecturas `Z_s` se tomaron en modo No-Trip (mayor incertidumbre). */
  readonly zsModoNoTrip: boolean;
  /** Resultado del contraste diferencial `Z_boca - Z_TS`. */
  readonly resultadoLazoDiferencialZs: ResultadoLazoDiferencialZs;
  /** Entradas consolidadas de transparencia para el panel «Cuentas». */
  readonly transparencia: readonly EntradaTransparencia[];
}

/** Campos editables de la pantalla Lazo Ω. */
type CamposLazoEditables = Pick<
  EstadoLazoSimpleVm,
  | 'submodo'
  | 'tipoVerificacionZs'
  | 'sistema'
  | 'material'
  | 'seccionActivosMm2'
  | 'seccionTierraMm2'
  | 'largoM'
  | 'margenLargoM'
  | 'temperaturaC'
  | 'parElegido'
  | 'puenteId'
  | 'lecturaUnicaOhm'
  | 'sector'
  | 'despejeAbierto'
  | 'lecturaLN'
  | 'lecturaLPE'
  | 'lecturaNPE'
  | 'puntosLinealidad'
  | 'patValorOhm'
  | 'patInstrumento'
  | 'patSensibilidadMa'
  | 'patTensionLimiteV'
  | 'patLimiteLocalOhm'
  | 'patLimiteVerificado'
  | 'zsTableroOhm'
  | 'zsBocaOhm'
  | 'zsModoNoTrip'
>;

/**
 * ViewModel simple de Lazo Ω: continuidad sin tensión (1 lectura, despeje 3 pares, linealidad R(x))
 * más verificación en servicio de PAT esquema TT y lazo diferencial `Z_s`.
 */
export class LazoSimpleViewModel {
  /** Almacén observable. */
  readonly estado: EstadoObservable<EstadoLazoSimpleVm>;

  private readonly obtenerConstantes: (m: MaterialConductor) => ConstantesMaterial;
  private readonly obtenerInstrumento: () => PerfilInstrumento;
  private readonly obtenerPuentes: () => readonly JuegoPuente[];
  private readonly obtenerUmbrales: () => UmbralesDecision;
  private contadorPuntos = 0;

  /** Construye el ViewModel con parámetros iniciales típicos de obra. */
  constructor(
    obtenerConstantes: (m: MaterialConductor) => ConstantesMaterial,
    obtenerInstrumento: () => PerfilInstrumento,
    obtenerPuentes: () => readonly JuegoPuente[],
    obtenerUmbrales: () => UmbralesDecision,
  ) {
    this.obtenerConstantes = obtenerConstantes;
    this.obtenerInstrumento = obtenerInstrumento;
    this.obtenerPuentes = obtenerPuentes;
    this.obtenerUmbrales = obtenerUmbrales;

    const iniciales: CamposLazoEditables = {
      submodo: 'sin_tension',
      tipoVerificacionZs: 'pat_tt',
      sistema: 'monofasico',
      material: 'cobre',
      seccionActivosMm2: 2.5,
      seccionTierraMm2: 2.5,
      largoM: 30,
      margenLargoM: 5,
      temperaturaC: 25,
      parElegido: { a: 'L', b: 'N' },
      puenteId: null,
      lecturaUnicaOhm: null,
      sector: 'Línea principal',
      despejeAbierto: false,
      lecturaLN: null,
      lecturaLPE: null,
      lecturaNPE: null,
      puntosLinealidad: [],
      patValorOhm: 12,
      patInstrumento: 'telurimetro_3p',
      patSensibilidadMa: 30,
      patTensionLimiteV: 24,
      patLimiteLocalOhm: 40,
      patLimiteVerificado: false,
      zsTableroOhm: 0.45,
      zsBocaOhm: 0.88,
      zsModoNoTrip: false,
    };

    this.estado = new EstadoObservable<EstadoLazoSimpleVm>(this.recalcular(iniciales));
  }

  /** Recalcula esperado, contraste sin tensión, despeje, linealidad y seguridad PAT/Z_s. */
  private recalcular(datos: CamposLazoEditables): EstadoLazoSimpleVm {
    const constantes = this.obtenerConstantes(datos.material);
    const instrumento = this.obtenerInstrumento();
    const puentes = this.obtenerPuentes();
    const umbrales = this.obtenerUmbrales();
    const puente = datos.puenteId ? (puentes.find((p) => p.id === datos.puenteId) ?? null) : null;

    const largoMinM = Math.max(0.5, datos.largoM - Math.abs(datos.margenLargoM));
    const largoMaxM = Math.max(largoMinM, datos.largoM + Math.abs(datos.margenLargoM));

    const paramsCircuito = {
      sistema: datos.sistema,
      tensionNominalV: datos.sistema === 'trifasico' ? 380 : 220,
      material: datos.material,
      constantesMaterial: constantes,
      seccionFaseMm2: datos.seccionActivosMm2,
      seccionNeutroMm2: datos.seccionActivosMm2,
      seccionTierraMm2: datos.seccionTierraMm2,
      largoMinM,
      largoMaxM,
      temperaturaMinC: datos.temperaturaC - 3,
      temperaturaMaxC: datos.temperaturaC + 5,
      corrienteA: 10,
      cosPhi: 1,
      toleranciaSeccionPorcentaje: 0,
    };

    const circuitoEsp = calcularCircuitoEsperado(paramsCircuito);
    const bloque = circuitoEsp.conCorreccionTemperatura;
    const esperadoParOhm = resistenciaEsperadaPar(bloque, datos.parElegido);
    const transparencia: EntradaTransparencia[] = [...circuitoEsp.transparencia];

    let resultadoPar: ResultadoParMedido | null = null;
    let interpretacionPar: ResultadoInterpretacion | null = null;
    let largoEquivalenteM: number | null = null;

    if (datos.lecturaUnicaOhm !== null && datos.lecturaUnicaOhm >= 0) {
      resultadoPar = procesarMedicionPar(
        {
          par: datos.parElegido,
          lecturasOhm: [datos.lecturaUnicaOhm],
          puente,
        },
        instrumento,
      );
      transparencia.unshift(resultadoPar.transparencia);

      interpretacionPar = evaluarCompatibilidad(
        resultadoPar.intervaloOhm,
        esperadoParOhm,
        umbrales,
        {
          nombreMagnitud: `Lazo ${etiquetaParConductores(datos.parElegido)}`,
          unidad: 'Ω',
          fuenteDominante: resultadoPar.fuenteDominante,
          esResistencia: true,
        },
      );

      const sA = seccionDeConductor(paramsCircuito, datos.parElegido.a);
      const sB = seccionDeConductor(paramsCircuito, datos.parElegido.b);
      const factorT = centroIntervalo(circuitoEsp.factorTemperatura);
      const ohmPorMetro = constantes.rho20OhmMm2PorM * factorT * (1 / sA + 1 / sB);
      if (ohmPorMetro > 0 && resultadoPar.mediaNetaOhm > 0) {
        largoEquivalenteM = resultadoPar.mediaNetaOhm / ohmPorMetro;
      }
    }

    // Despeje opcional de 3 conductores si el usuario cargó las 3 lecturas
    let despeje: ResultadoDespejeTriada | null = null;
    const interpretacionConductores: Partial<Record<IdConductor, ResultadoInterpretacion>> = {};
    let relacionTierraFase: ResultadoRelacionTierraFase | null = null;
    let simetriaFaseNeutro: ResultadoSimetriaFaseNeutro | null = null;
    let estimacionLargo: ResultadoEstimacionLargo | null = null;

    if (datos.lecturaLN !== null && datos.lecturaLPE !== null && datos.lecturaNPE !== null) {
      const idFase: IdConductor = datos.sistema === 'trifasico' ? 'L1' : 'L';
      const pLN = procesarMedicionPar(
        { par: { a: idFase, b: 'N' }, lecturasOhm: [datos.lecturaLN], puente },
        instrumento,
      );
      const pLPE = procesarMedicionPar(
        { par: { a: idFase, b: 'PE' }, lecturasOhm: [datos.lecturaLPE], puente },
        instrumento,
      );
      const pNPE = procesarMedicionPar(
        { par: { a: 'N', b: 'PE' }, lecturasOhm: [datos.lecturaNPE], puente },
        instrumento,
      );
      despeje = despejarTriadaConductores(pLN, pLPE, pNPE);
      transparencia.push(despeje.transparencia);

      for (const idCond of despeje.conductores) {
        const resCond = despeje.porConductor[idCond];
        if (resCond) {
          interpretacionConductores[idCond] = evaluarCompatibilidad(
            resCond.intervaloOhm,
            resistenciaEsperadaConductor(bloque, idCond),
            umbrales,
            { nombreMagnitud: `Conductor ${idCond}`, unidad: 'Ω', esResistencia: true },
          );
        }
      }

      const rF = despeje.porConductor[idFase]?.intervaloOhm;
      const rN = despeje.porConductor['N']?.intervaloOhm;
      const rPE = despeje.porConductor['PE']?.intervaloOhm;
      if (rF && rPE) {
        relacionTierraFase = evaluarRelacionTierraFase(
          rPE,
          rF,
          datos.seccionActivosMm2,
          datos.seccionTierraMm2,
          umbrales,
        );
      }
      if (rF && rN) {
        simetriaFaseNeutro = evaluarSimetriaFaseNeutro(
          rF,
          rN,
          datos.seccionActivosMm2,
          datos.seccionActivosMm2,
          umbrales,
        );
        estimacionLargo = estimarLargoDesdeConductores(rF, rN, paramsCircuito, umbrales);
        transparencia.push(estimacionLargo.transparencia);
      }
    }

    // Análisis de linealidad multipunto R(x) = R₀ + m · x
    let linealidad: ResultadoLinealidadRecorrido | null = null;
    if (datos.puntosLinealidad.length >= 2) {
      const distanciasUnicas = new Set(datos.puntosLinealidad.map((p) => p.distanciaM));
      if (distanciasUnicas.size >= 2) {
        const sA = seccionDeConductor(paramsCircuito, datos.parElegido.a);
        const sB = seccionDeConductor(paramsCircuito, datos.parElegido.b);
        const pendienteEsp = pendienteEsperadaLazoOhmPorM(paramsCircuito, sA, sB);

        const puntosRecorrido: PuntoRecorrido[] = datos.puntosLinealidad.map((p) => {
          const proc = procesarMedicionPar(
            { par: datos.parElegido, lecturasOhm: [p.lecturaOhm], puente },
            instrumento,
          );
          const uDist = Math.min(2, p.distanciaM * 0.05);
          return {
            id: p.id,
            etiqueta: p.etiqueta,
            modoDistancia: 'acumulada',
            distanciaMinM: Math.max(0, p.distanciaM - uDist),
            distanciaMaxM: p.distanciaM + uDist,
            resistenciaOhm: proc.mediaNetaOhm,
            incertidumbreOhm: semiAnchoIntervalo(proc.intervaloOhm),
          };
        });

        linealidad = analizarLinealidadRecorrido(puntosRecorrido, pendienteEsp, umbrales);
        transparencia.push(linealidad.transparencia);
      }
    }

    // Seguridad en servicio: PAT esquema TT y Lazo diferencial Z_s
    const resultadoPatTt = evaluarPatEsquemaTt({
      valorMedidoOhm: datos.patValorOhm,
      instrumento: datos.patInstrumento,
      sensibilidadDiferencialMa: datos.patSensibilidadMa,
      tensionLimiteContactoV: datos.patTensionLimiteV,
      limiteLocalMaximoOhm: datos.patLimiteLocalOhm > 0 ? datos.patLimiteLocalOhm : null,
      limiteVerificadoUsuario: datos.patLimiteVerificado,
    });

    const resultadoLazoDiferencialZs = evaluarLazoDiferencialZs(
      {
        zTableroOhm: datos.zsTableroOhm,
        zBocaOhm: datos.zsBocaOhm,
        esperadoTramoOhm: esperadoParOhm,
        tensionFaseV: 220,
        modoNoTrip: datos.zsModoNoTrip,
      },
      umbrales,
    );

    const transparenciaFinal: readonly EntradaTransparencia[] =
      datos.submodo === 'pat_zs'
        ? [
            datos.tipoVerificacionZs === 'pat_tt'
              ? resultadoPatTt.transparencia
              : resultadoLazoDiferencialZs.transparencia,
            ...circuitoEsp.transparencia,
          ]
        : transparencia;

    return {
      ...datos,
      esperadoParOhm,
      tierraMenorQueActivos: circuitoEsp.tierraMenorQueActivos,
      resultadoPar,
      interpretacionPar,
      largoEquivalenteM,
      despeje,
      interpretacionConductores,
      relacionTierraFase,
      simetriaFaseNeutro,
      estimacionLargo,
      linealidad,
      resultadoPatTt,
      resultadoLazoDiferencialZs,
      transparencia: transparenciaFinal,
    };
  }

  /** Actualiza parcialmente los parámetros y recalcula de inmediato. */
  actualizar(parcial: Partial<CamposLazoEditables>): void {
    this.estado.actualizar((ant) => {
      const base: CamposLazoEditables = {
        submodo: ant.submodo,
        tipoVerificacionZs: ant.tipoVerificacionZs,
        sistema: ant.sistema,
        material: ant.material,
        seccionActivosMm2: ant.seccionActivosMm2,
        seccionTierraMm2: ant.seccionTierraMm2,
        largoM: ant.largoM,
        margenLargoM: ant.margenLargoM,
        temperaturaC: ant.temperaturaC,
        parElegido: ant.parElegido,
        puenteId: ant.puenteId,
        lecturaUnicaOhm: ant.lecturaUnicaOhm,
        sector: ant.sector,
        despejeAbierto: ant.despejeAbierto,
        lecturaLN: ant.lecturaLN,
        lecturaLPE: ant.lecturaLPE,
        lecturaNPE: ant.lecturaNPE,
        puntosLinealidad: ant.puntosLinealidad,
        patValorOhm: ant.patValorOhm,
        patInstrumento: ant.patInstrumento,
        patSensibilidadMa: ant.patSensibilidadMa,
        patTensionLimiteV: ant.patTensionLimiteV,
        patLimiteLocalOhm: ant.patLimiteLocalOhm,
        patLimiteVerificado: ant.patLimiteVerificado,
        zsTableroOhm: ant.zsTableroOhm,
        zsBocaOhm: ant.zsBocaOhm,
        zsModoNoTrip: ant.zsModoNoTrip,
        ...parcial,
      };
      return this.recalcular(base);
    });
  }

  /** Agrega una boca/punto al análisis de linealidad `R(x)`. */
  agregarPuntoLinealidad(distanciaM?: number, lecturaOhm?: number, etiqueta?: string): void {
    const ant = this.estado.obtener();
    this.contadorPuntos += 1;
    const indice = ant.puntosLinealidad.length + 1;
    const distSugerida =
      distanciaM ??
      (ant.puntosLinealidad.length === 0
        ? Math.max(5, Math.round(ant.largoM / 3))
        : (ant.puntosLinealidad.at(-1)?.distanciaM ?? 0) + 10);
    const lecturaSugerida = lecturaOhm ?? ant.lecturaUnicaOhm ?? 0.25;
    const nuevo: PuntoLinealidadSimple = {
      id: `pto-${this.contadorPuntos}`,
      etiqueta: etiqueta?.trim() || `Boca ${indice}`,
      distanciaM: Math.max(0.5, distSugerida),
      lecturaOhm: Math.max(0, lecturaSugerida),
    };
    this.actualizar({ puntosLinealidad: [...ant.puntosLinealidad, nuevo] });
  }

  /** Modifica distancia, lectura o etiqueta de un punto de linealidad existente. */
  actualizarPuntoLinealidad(id: string, parcial: Partial<Omit<PuntoLinealidadSimple, 'id'>>): void {
    const actuales = this.estado.obtener().puntosLinealidad;
    this.actualizar({
      puntosLinealidad: actuales.map((p) => (p.id === id ? { ...p, ...parcial } : p)),
    });
  }

  /** Elimina un punto de la tabla de linealidad `R(x)`. */
  eliminarPuntoLinealidad(id: string): void {
    const actuales = this.estado.obtener().puntosLinealidad;
    this.actualizar({
      puntosLinealidad: actuales.filter((p) => p.id !== id),
    });
  }

  /** Cambia entre monofásico y trifásico adaptando el par elegido si usaba «L». */
  cambiarSistema(sistema: SistemaElectrico): void {
    const parActual = this.estado.obtener().parElegido;
    const parElegido: ParConductores =
      sistema === 'trifasico' && (parActual.a === 'L' || parActual.b === 'L')
        ? { a: 'L1', b: 'N' }
        : sistema === 'monofasico' &&
            (parActual.a === 'L1' || parActual.a === 'L2' || parActual.b === 'L2')
          ? { a: 'L', b: 'N' }
          : parActual;
    this.actualizar({ sistema, parElegido });
  }

  /** Recalcula ante cambios externos de instrumento, puentes o umbrales. */
  refrescar(): void {
    this.actualizar({});
  }
}
