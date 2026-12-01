import {
  etiquetaParConductores,
  type IdConductor,
  type ParConductores,
  type SistemaElectrico,
  type UmbralesDecision,
} from '../model/core/tipos.js';
import {
  calcularCircuitoEsperado,
  resistenciaEsperadaConductor,
  resistenciaEsperadaPar,
  seccionDeConductor,
  type ParametrosCircuito,
} from '../model/modulos/lazo-caida/circuito.js';
import {
  analizarLinealidadRecorrido,
  estimarLargoDesdeConductores,
  evaluarRelacionTierraFase,
  evaluarSimetriaFaseNeutro,
  pendienteEsperadaLazoOhmPorM,
  type ModoDistanciaRecorrido,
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
import type { RegistroMedicionParGuardada } from '../model/repositorios/interfaces.js';
import type { NotificarSnackbar } from './equipamiento-vm.js';
import { EstadoObservable } from './observable.js';

/**
 * Índice de paso del flujo guiado de medición de pares desenergizados.
 * 0: Preparación y seguridad | 1: Par 1 | 2: Par 2 | 3: Par 3 | 4: Despeje y coherencia.
 */
export type PasoMedicion = 0 | 1 | 2 | 3 | 4;

/**
 * Resultado consolidado de un par de conductores en el flujo guiado.
 */
export interface EstadoParEvaluado {
  /** Registro editable del par y sus repeticiones. */
  readonly registro: RegistroMedicionParGuardada;
  /** Resultado metrológico si hay al menos una lectura cargada. */
  readonly resultado: ResultadoParMedido | null;
  /** Interpretación en 3 zonas contra el lazo esperado con temperatura. */
  readonly interpretacion: ResultadoInterpretacion | null;
}

/**
 * Estado observable completo del flujo guiado de medición y controles de coherencia.
 */
export interface EstadoMedicionVm {
  /** Paso actual del asistente (0 a 4). */
  readonly pasoActual: PasoMedicion;
  /** Confirmación explícita de que el circuito está desenergizado y verificado sin tensión. */
  readonly desenergizadoVerificado: boolean;
  /** Tres ranuras de medición de pares elegibles libremente (por ejemplo «Línea y Neutro»). */
  readonly pares: readonly [EstadoParEvaluado, EstadoParEvaluado, EstadoParEvaluado];
  /** Despeje de los 3 conductores cuando los 3 pares forman un triángulo válido y tienen lecturas. */
  readonly despeje: ResultadoDespejeTriada | null;
  /** Interpretación individual de cada conductor despejado frente a lo esperado. */
  readonly interpretacionConductores: Readonly<
    Partial<Record<IdConductor, ResultadoInterpretacion>>
  >;
  /** Error descriptivo si los 3 pares elegidos no forman un triángulo cerrado de 3 conductores. */
  readonly errorTriada: string | null;
  /** Control de coherencia R_PE / R_F vs S_F / S_PE (si la tríada incluye fase y tierra). */
  readonly relacionTierraFase: ResultadoRelacionTierraFase | null;
  /** Control de simetría Fase vs Neutro (si la tríada incluye fase y neutro). */
  readonly simetriaFaseNeutro: ResultadoSimetriaFaseNeutro | null;
  /** Estimación del largo real desde fase y neutro (si ambos fueron despejados). */
  readonly estimacionLargo: ResultadoEstimacionLargo | null;
  /** Modo de ingreso elegido por defecto para nuevos puntos de linealidad. */
  readonly modoDistanciaDefault: ModoDistanciaRecorrido;
  /** Puntos medidos a lo largo del recorrido para verificar linealidad. */
  readonly puntosRecorrido: readonly PuntoRecorrido[];
  /** Resultado del análisis de linealidad multi-punto (disponible con >= 2 puntos). */
  readonly linealidad: ResultadoLinealidadRecorrido | null;
  /** Error si los puntos de recorrido no permiten regresión (por ejemplo distancias repetidas). */
  readonly errorLinealidad: string | null;
}

/**
 * Crea los tres pares iniciales por defecto según sistema monofásico o trifásico.
 */
function crearParesIniciales(
  sistema: SistemaElectrico,
  puentes: readonly JuegoPuente[],
): readonly [
  RegistroMedicionParGuardada,
  RegistroMedicionParGuardada,
  RegistroMedicionParGuardada,
] {
  const p1 = puentes[0]?.id ?? null;
  const p2 = puentes[1]?.id ?? p1;
  const p3 = puentes[2]?.id ?? p1;

  if (sistema === 'trifasico') {
    return [
      { id: 'par-1', par: { a: 'L1', b: 'N' }, lecturasOhm: [], puenteId: p1, nota: '' },
      { id: 'par-2', par: { a: 'L1', b: 'PE' }, lecturasOhm: [], puenteId: p2, nota: '' },
      { id: 'par-3', par: { a: 'N', b: 'PE' }, lecturasOhm: [], puenteId: p3, nota: '' },
    ];
  }
  return [
    { id: 'par-1', par: { a: 'L', b: 'N' }, lecturasOhm: [], puenteId: p1, nota: '' },
    { id: 'par-2', par: { a: 'L', b: 'PE' }, lecturasOhm: [], puenteId: p2, nota: '' },
    { id: 'par-3', par: { a: 'N', b: 'PE' }, lecturasOhm: [], puenteId: p3, nota: '' },
  ];
}

/**
 * ViewModel del flujo guiado de medición de pares, despeje individual y controles de coherencia.
 * No toca el DOM ni depende de Lit; 100 % testeable en Node.
 */
export class MedicionViewModel {
  /** Almacén observable del flujo de medición. */
  readonly estado: EstadoObservable<EstadoMedicionVm>;

  /** Proveedor del circuito activo. */
  private readonly obtenerCircuito: () => ParametrosCircuito;

  /** Proveedor del instrumento activo. */
  private readonly obtenerInstrumento: () => PerfilInstrumento;

  /** Proveedor de los juegos de puentes disponibles. */
  private readonly obtenerPuentes: () => readonly JuegoPuente[];

  /** Proveedor de los umbrales de decisión vigentes. */
  private readonly obtenerUmbrales: () => UmbralesDecision;

  /** Notificador para snackbars con acción Deshacer. */
  private readonly notificar: NotificarSnackbar;

  /** Registros crudos de los 3 pares editables. */
  private registrosPares: [
    RegistroMedicionParGuardada,
    RegistroMedicionParGuardada,
    RegistroMedicionParGuardada,
  ];

  /** Puntos crudos de linealidad. */
  private puntos: PuntoRecorrido[] = [];

  /** Modo de distancia seleccionado para nuevos puntos. */
  private modoDistancia: ModoDistanciaRecorrido = 'acumulada';

  /** Paso actual. */
  private pasoActual: PasoMedicion = 0;

  /** Confirmación de circuito desenergizado. */
  private desenergizado = false;

  /** Construye el ViewModel del flujo guiado de medición. */
  constructor(
    obtenerCircuito: () => ParametrosCircuito,
    obtenerInstrumento: () => PerfilInstrumento,
    obtenerPuentes: () => readonly JuegoPuente[],
    obtenerUmbrales: () => UmbralesDecision,
    notificar: NotificarSnackbar,
  ) {
    this.obtenerCircuito = obtenerCircuito;
    this.obtenerInstrumento = obtenerInstrumento;
    this.obtenerPuentes = obtenerPuentes;
    this.obtenerUmbrales = obtenerUmbrales;
    this.notificar = notificar;

    const iniciales = crearParesIniciales(obtenerCircuito().sistema, obtenerPuentes());
    this.registrosPares = [iniciales[0], iniciales[1], iniciales[2]];
    this.estado = new EstadoObservable<EstadoMedicionVm>(this.calcularEstado());
  }

  /** Recalcula todo el estado derivado (pares, despeje, coherencia y linealidad). */
  recalcular(): void {
    this.estado.establecer(this.calcularEstado());
  }

  /** Adapta los 3 pares cuando cambia el sistema eléctrico (monofásico ↔ trifásico) si estaban vacíos. */
  sincronizarConSistema(sistema: SistemaElectrico): void {
    const conductoresMonofasicos = new Set<IdConductor>(['L', 'N', 'PE']);
    const usaL = this.registrosPares.some((r) => r.par.a === 'L' || r.par.b === 'L');
    const usaTrifasico = this.registrosPares.some(
      (r) => !conductoresMonofasicos.has(r.par.a) || !conductoresMonofasicos.has(r.par.b),
    );
    if ((sistema === 'trifasico' && usaL) || (sistema === 'monofasico' && usaTrifasico)) {
      const nuevos = crearParesIniciales(sistema, this.obtenerPuentes());
      this.registrosPares = [nuevos[0], nuevos[1], nuevos[2]];
    }
    this.recalcular();
  }

  /** Carga los registros y puntos de una sesión guardada. */
  cargarSesion(
    medicionesPares: readonly RegistroMedicionParGuardada[],
    puntosRecorrido: readonly PuntoRecorrido[],
    desenergizadoVerificado: boolean,
  ): void {
    const porDefecto = crearParesIniciales(this.obtenerCircuito().sistema, this.obtenerPuentes());
    this.registrosPares = [
      medicionesPares[0] ?? porDefecto[0],
      medicionesPares[1] ?? porDefecto[1],
      medicionesPares[2] ?? porDefecto[2],
    ];
    this.puntos = [...puntosRecorrido];
    this.desenergizado = desenergizadoVerificado;
    this.recalcular();
  }

  /** Devuelve una instantánea serializable de los registros para persistencia. */
  exportarParaSesion(): {
    readonly medicionesPares: readonly RegistroMedicionParGuardada[];
    readonly puntosRecorrido: readonly PuntoRecorrido[];
    readonly desenergizadoVerificado: boolean;
  } {
    return {
      medicionesPares: [...this.registrosPares],
      puntosRecorrido: [...this.puntos],
      desenergizadoVerificado: this.desenergizado,
    };
  }

  /** Confirma o revoca la verificación de circuito desenergizado. */
  establecerDesenergizadoVerificado(verificado: boolean): void {
    this.desenergizado = verificado;
    this.recalcular();
  }

  /** Navega a un paso específico del flujo guiado (0 a 4). */
  irAPaso(paso: PasoMedicion): void {
    this.pasoActual = paso;
    this.recalcular();
  }

  /** Avanza un paso en el flujo guiado (también invocado por gesto horizontal opcional). */
  avanzarPaso(): void {
    if (this.pasoActual < 4) {
      this.pasoActual = (this.pasoActual + 1) as PasoMedicion;
      this.recalcular();
    }
  }

  /** Retrocede un paso en el flujo guiado. */
  retrocederPaso(): void {
    if (this.pasoActual > 0) {
      this.pasoActual = (this.pasoActual - 1) as PasoMedicion;
      this.recalcular();
    }
  }

  /** Selecciona qué par de conductores se está midiendo en la ranura `indice` (0, 1 o 2). */
  cambiarParConductores(indice: 0 | 1 | 2, par: ParConductores): void {
    if (par.a === par.b) return;
    const actual = this.registrosPares[indice];
    this.registrosPares[indice] = { ...actual, par };
    this.recalcular();
  }

  /** Aplica una tríada prearmada de 3 conductores (por ejemplo `{L1, L2, PE}` o `{L1, L2, L3}`). */
  aplicarTriada(c1: IdConductor, c2: IdConductor, c3: IdConductor): void {
    this.registrosPares[0] = { ...this.registrosPares[0], par: { a: c1, b: c2 } };
    this.registrosPares[1] = { ...this.registrosPares[1], par: { a: c1, b: c3 } };
    this.registrosPares[2] = { ...this.registrosPares[2], par: { a: c2, b: c3 } };
    this.recalcular();
  }

  /** Asigna qué juego de puentes calibrado se usó en un par (o `null` para no descontar puente). */
  cambiarPuenteDePar(indice: 0 | 1 | 2, puenteId: string | null): void {
    const actual = this.registrosPares[indice];
    this.registrosPares[indice] = { ...actual, puenteId };
    this.recalcular();
  }

  /** Actualiza la nota breve de obra de un par medido. */
  cambiarNotaDePar(indice: 0 | 1 | 2, nota: string): void {
    const actual = this.registrosPares[indice];
    this.registrosPares[indice] = { ...actual, nota };
    this.recalcular();
  }

  /** Agrega una nueva lectura repetida (en Ω) a la ranura de par indicada. */
  agregarLectura(indice: 0 | 1 | 2, valorOhm: number): void {
    if (!Number.isFinite(valorOhm) || valorOhm < 0) return;
    const actual = this.registrosPares[indice];
    this.registrosPares[indice] = {
      ...actual,
      lecturasOhm: [...actual.lecturasOhm, valorOhm],
    };
    this.recalcular();
  }

  /** Elimina una lectura individual ofreciendo Deshacer por snackbar. */
  eliminarLectura(indicePar: 0 | 1 | 2, indiceLectura: number): void {
    const actual = this.registrosPares[indicePar];
    const valorEliminado = actual.lecturasOhm[indiceLectura];
    if (valorEliminado === undefined) return;

    const copiaAnterior = [...actual.lecturasOhm];
    this.registrosPares[indicePar] = {
      ...actual,
      lecturasOhm: actual.lecturasOhm.filter((_, i) => i !== indiceLectura),
    };
    this.recalcular();

    this.notificar(
      `Lectura eliminada de ${etiquetaParConductores(actual.par)}.`,
      'Deshacer',
      () => {
        this.registrosPares[indicePar] = {
          ...this.registrosPares[indicePar],
          lecturasOhm: copiaAnterior,
        };
        this.recalcular();
      },
    );
  }

  /** Cambia el modo de distancia por defecto (acumulada desde tablero o tramo incremental). */
  cambiarModoDistancia(modo: ModoDistanciaRecorrido): void {
    this.modoDistancia = modo;
    this.recalcular();
  }

  /** Agrega un punto medido a lo largo del recorrido para evaluar linealidad. */
  agregarPuntoRecorrido(punto: Omit<PuntoRecorrido, 'id'>): void {
    const nuevo: PuntoRecorrido = {
      ...punto,
      id: `pto-${Date.now()}-${this.puntos.length + 1}`,
    };
    this.puntos = [...this.puntos, nuevo];
    this.recalcular();
  }

  /** Elimina un punto de linealidad ofreciendo Deshacer por snackbar. */
  eliminarPuntoRecorrido(id: string): void {
    const anterior = [...this.puntos];
    const eliminado = anterior.find((p) => p.id === id);
    if (!eliminado) return;
    this.puntos = anterior.filter((p) => p.id !== id);
    this.recalcular();
    this.notificar(`Punto «${eliminado.etiqueta}» eliminado.`, 'Deshacer', () => {
      this.puntos = anterior;
      this.recalcular();
    });
  }

  /** Ejecuta el motor de cálculo completo para construir la instantánea de estado. */
  private calcularEstado(): EstadoMedicionVm {
    const circuito = this.obtenerCircuito();
    const instrumento = this.obtenerInstrumento();
    const puentes = this.obtenerPuentes();
    const umbrales = this.obtenerUmbrales();

    let esperadoCircuito = null;
    try {
      esperadoCircuito = calcularCircuitoEsperado(circuito);
    } catch {
      esperadoCircuito = null;
    }

    const bloqueTermico = esperadoCircuito?.conCorreccionTemperatura ?? null;

    const paresEvaluados = this.registrosPares.map((registro): EstadoParEvaluado => {
      if (registro.lecturasOhm.length === 0) {
        return { registro, resultado: null, interpretacion: null };
      }
      const puente = registro.puenteId
        ? (puentes.find((p) => p.id === registro.puenteId) ?? null)
        : null;
      const resultado = procesarMedicionPar(
        {
          par: registro.par,
          lecturasOhm: registro.lecturasOhm,
          puente,
        },
        instrumento,
      );
      const interpretacion = bloqueTermico
        ? evaluarCompatibilidad(
            resultado.intervaloOhm,
            resistenciaEsperadaPar(bloqueTermico, registro.par),
            umbrales,
            {
              nombreMagnitud: `Lazo ${etiquetaParConductores(registro.par)}`,
              unidad: 'Ω',
              fuenteDominante: resultado.fuenteDominante,
              esResistencia: true,
            },
          )
        : null;
      return { registro, resultado, interpretacion };
    }) as [EstadoParEvaluado, EstadoParEvaluado, EstadoParEvaluado];

    let despeje: ResultadoDespejeTriada | null = null;
    let errorTriada: string | null = null;
    const interpretacionConductores: Partial<Record<IdConductor, ResultadoInterpretacion>> = {};
    let relacionTierraFase: ResultadoRelacionTierraFase | null = null;
    let simetriaFaseNeutro: ResultadoSimetriaFaseNeutro | null = null;
    let estimacionLargo: ResultadoEstimacionLargo | null = null;

    const r0 = paresEvaluados[0].resultado;
    const r1 = paresEvaluados[1].resultado;
    const r2 = paresEvaluados[2].resultado;

    if (r0 && r1 && r2) {
      try {
        despeje = despejarTriadaConductores(r0, r1, r2);
        if (bloqueTermico) {
          for (const idCond of despeje.conductores) {
            const condDesp = despeje.porConductor[idCond];
            if (condDesp) {
              interpretacionConductores[idCond] = evaluarCompatibilidad(
                condDesp.intervaloOhm,
                resistenciaEsperadaConductor(bloqueTermico, idCond),
                umbrales,
                {
                  nombreMagnitud: `Conductor ${idCond}`,
                  unidad: 'Ω',
                  fuenteDominante: despeje.fuenteDominante,
                  esResistencia: true,
                },
              );
            }
          }
        }

        // Busca un conductor de fase despejado (`L`, `L1`, `L2` o `L3`)
        const idFase = despeje.conductores.find(
          (c) => c === 'L' || c === 'L1' || c === 'L2' || c === 'L3',
        );
        const rFase = idFase ? despeje.porConductor[idFase]?.intervaloOhm : undefined;
        const rNeutro = despeje.porConductor['N']?.intervaloOhm;
        const rTierra = despeje.porConductor['PE']?.intervaloOhm;

        if (rFase && rTierra) {
          relacionTierraFase = evaluarRelacionTierraFase(
            rTierra,
            rFase,
            circuito.seccionFaseMm2,
            circuito.seccionTierraMm2,
            umbrales,
          );
        }
        if (rFase && rNeutro) {
          simetriaFaseNeutro = evaluarSimetriaFaseNeutro(
            rFase,
            rNeutro,
            circuito.seccionFaseMm2,
            circuito.seccionNeutroMm2,
            umbrales,
          );
          if (esperadoCircuito) {
            estimacionLargo = estimarLargoDesdeConductores(rFase, rNeutro, circuito, umbrales);
          }
        }
      } catch (err) {
        errorTriada =
          err instanceof Error ? err.message : 'Los tres pares no forman un triángulo válido.';
      }
    }

    let linealidad: ResultadoLinealidadRecorrido | null = null;
    let errorLinealidad: string | null = null;
    if (this.puntos.length >= 2 && esperadoCircuito) {
      try {
        const parBase = this.registrosPares[0].par;
        const pend = pendienteEsperadaLazoOhmPorM(
          circuito,
          seccionDeConductor(circuito, parBase.a),
          seccionDeConductor(circuito, parBase.b),
        );
        linealidad = analizarLinealidadRecorrido(this.puntos, pend, umbrales);
      } catch (err) {
        errorLinealidad = err instanceof Error ? err.message : 'No se pudo calcular linealidad.';
      }
    }

    return {
      pasoActual: this.pasoActual,
      desenergizadoVerificado: this.desenergizado,
      pares: paresEvaluados,
      despeje,
      interpretacionConductores,
      errorTriada,
      relacionTierraFase,
      simetriaFaseNeutro,
      estimacionLargo,
      modoDistanciaDefault: this.modoDistancia,
      puntosRecorrido: [...this.puntos],
      linealidad,
      errorLinealidad,
    };
  }
}
