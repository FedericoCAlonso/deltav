import type { RegistroEvaluacionArco } from '../model/repositorios/interfaces.js';
import { EstadoObservable } from './observable.js';

/**
 * Métricas agregadas para comparar objetivamente velocidad y precisión entre teclado y arco.
 */
export interface ResumenComparativoArco {
  /** Cantidad de ensayos realizados con teclado/chips. */
  readonly ensayosTeclado: number;
  /** Tiempo promedio con teclado en milisegundos. */
  readonly tiempoMedioTecladoMs: number | null;
  /** Error absoluto promedio con teclado. */
  readonly errorMedioTeclado: number | null;
  /** Cantidad de ensayos realizados con el control en arco experimental. */
  readonly ensayosArco: number;
  /** Tiempo promedio con control en arco en milisegundos. */
  readonly tiempoMedioArcoMs: number | null;
  /** Error absoluto promedio con control en arco. */
  readonly errorMedioArco: number | null;
}

/**
 * Estado observable de la prueba interna comparativa de uso (teclado vs control en arco).
 */
export interface EstadoEvaluacionArcoVm {
  /** Indica si hay un ensayo cronometrado en curso. */
  readonly enCurso: boolean;
  /** Método actualmente bajo ensayo. */
  readonly metodoActual: 'teclado' | 'arco';
  /** Valor objetivo en ohmios que el usuario debe ingresar. */
  readonly valorObjetivo: number;
  /** Instante de inicio en ms (reloj monotónico/Date.now). */
  readonly inicioMs: number;
  /** Historial persistido de ensayos completados. */
  readonly registros: readonly RegistroEvaluacionArco[];
  /** Estadísticas comparativas calculadas. */
  readonly resumen: ResumenComparativoArco;
}

/** Valores objetivo representativos de lecturas de lazo en obra (Ω). */
const OBJETIVOS_ENSAYO: readonly number[] = [0.24, 0.42, 0.68, 1.15, 0.35, 0.87, 1.42, 0.53];

/**
 * Calcula estadísticas agregadas por método (teclado vs arco).
 */
function calcularResumen(registros: readonly RegistroEvaluacionArco[]): ResumenComparativoArco {
  const deTeclado = registros.filter((r) => r.metodo === 'teclado');
  const deArco = registros.filter((r) => r.metodo === 'arco');
  const promedio = (valores: readonly number[]): number | null =>
    valores.length === 0 ? null : valores.reduce((a, b) => a + b, 0) / valores.length;

  return {
    ensayosTeclado: deTeclado.length,
    tiempoMedioTecladoMs: promedio(deTeclado.map((r) => r.duracionMs)),
    errorMedioTeclado: promedio(deTeclado.map((r) => r.errorAbsoluto)),
    ensayosArco: deArco.length,
    tiempoMedioArcoMs: promedio(deArco.map((r) => r.duracionMs)),
    errorMedioArco: promedio(deArco.map((r) => r.errorAbsoluto)),
  };
}

/**
 * ViewModel de evaluación experimental: mide velocidad y precisión reales
 * del control en arco frente al teclado numérico antes de decidir activarlo en obra.
 */
export class EvaluacionArcoViewModel {
  /** Estado observable del banco de pruebas interno. */
  readonly estado: EstadoObservable<EstadoEvaluacionArcoVm>;

  /** Callback para persistir cada ensayo en Ajustes. */
  private readonly alRegistrar: (registro: RegistroEvaluacionArco) => Promise<void>;

  /** Índice rotativo de valores objetivo. */
  private indiceObjetivo = 0;

  /** Construye el ViewModel de evaluación experimental. */
  constructor(
    alRegistrar: (registro: RegistroEvaluacionArco) => Promise<void>,
    registrosIniciales: readonly RegistroEvaluacionArco[] = [],
  ) {
    this.alRegistrar = alRegistrar;
    this.estado = new EstadoObservable<EstadoEvaluacionArcoVm>({
      enCurso: false,
      metodoActual: 'teclado',
      valorObjetivo: OBJETIVOS_ENSAYO[0] ?? 0.42,
      inicioMs: 0,
      registros: registrosIniciales,
      resumen: calcularResumen(registrosIniciales),
    });
  }

  /** Sincroniza el historial cuando se cargan los ajustes desde IndexedDB. */
  cargarRegistros(registros: readonly RegistroEvaluacionArco[]): void {
    this.estado.actualizar((ant) => ({
      ...ant,
      registros,
      resumen: calcularResumen(registros),
    }));
  }

  /** Inicia una nueva prueba cronometrada con un objetivo en ohmios. */
  iniciarEnsayo(metodo: 'teclado' | 'arco', ahoraMs = Date.now()): void {
    const objetivo = OBJETIVOS_ENSAYO[this.indiceObjetivo % OBJETIVOS_ENSAYO.length] ?? 0.42;
    this.indiceObjetivo += 1;
    this.estado.actualizar((ant) => ({
      ...ant,
      enCurso: true,
      metodoActual: metodo,
      valorObjetivo: objetivo,
      inicioMs: ahoraMs,
    }));
  }

  /** Confirma el valor ingresado, calcula error y duración, y guarda el resultado. */
  async confirmarValor(
    ingresado: number,
    ahoraMs = Date.now(),
  ): Promise<RegistroEvaluacionArco | null> {
    const actual = this.estado.obtener();
    if (!actual.enCurso || !Number.isFinite(ingresado)) return null;

    const registro: RegistroEvaluacionArco = {
      fechaIso: new Date(ahoraMs).toISOString(),
      metodo: actual.metodoActual,
      objetivo: actual.valorObjetivo,
      ingresado,
      errorAbsoluto: Math.abs(ingresado - actual.valorObjetivo),
      duracionMs: Math.max(1, ahoraMs - actual.inicioMs),
    };

    const nuevos = [...actual.registros, registro];
    this.estado.actualizar((ant) => ({
      ...ant,
      enCurso: false,
      registros: nuevos,
      resumen: calcularResumen(nuevos),
    }));

    await this.alRegistrar(registro);
    return registro;
  }
}
