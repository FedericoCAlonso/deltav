import type {
  ConstantesMaterial,
  MaterialConductor,
  SistemaElectrico,
} from '../model/core/tipos.js';
import {
  calcularCircuitoEsperado,
  crearParametrosCircuitoIniciales,
  validarParametrosCircuito,
  type ParametrosCircuito,
  type ResultadoCircuitoEsperado,
} from '../model/modulos/lazo-caida/circuito.js';
import { EstadoObservable } from './observable.js';

/**
 * Estado observable del editor de circuito y cálculo esperado de lazo y caída de tensión.
 */
export interface EstadoCircuitoVm {
  /** Nombre editable de la sesión o circuito en obra. */
  readonly nombreSesion: string;
  /** Parámetros actuales del circuito. */
  readonly parametros: ParametrosCircuito;
  /** Errores de validación detectados (vacío si es calculable). */
  readonly errores: readonly string[];
  /** Resultado esperado calculado por intervalos (null si hay errores de entrada). */
  readonly resultado: ResultadoCircuitoEsperado | null;
}

/**
 * ViewModel del sub-módulo Circuito: gestiona parámetros independientes (F, N, PE),
 * validaciones y cálculo esperado en tiempo real sin tocar el DOM.
 */
export class CircuitoViewModel {
  /** Almacén observable del estado del circuito. */
  readonly estado: EstadoObservable<EstadoCircuitoVm>;

  /** Proveedor de constantes de material actuales configuradas en Ajustes. */
  private readonly obtenerConstantes: (material: MaterialConductor) => ConstantesMaterial;

  /**
   * Crea el ViewModel con parámetros iniciales representativos de CABA/AMBA.
   * @param obtenerConstantes Función que devuelve las constantes físicas editadas para cada material.
   */
  constructor(obtenerConstantes: (material: MaterialConductor) => ConstantesMaterial) {
    this.obtenerConstantes = obtenerConstantes;
    const iniciales = crearParametrosCircuitoIniciales();
    this.estado = new EstadoObservable<EstadoCircuitoVm>(
      this.recalcular('Circuito principal', iniciales),
    );
  }

  /**
   * Recalcula validaciones y resultado esperado a partir de los parámetros provistos.
   */
  private recalcular(nombreSesion: string, parametros: ParametrosCircuito): EstadoCircuitoVm {
    const errores = validarParametrosCircuito(parametros);
    const resultado = errores.length === 0 ? calcularCircuitoEsperado(parametros) : null;
    return { nombreSesion, parametros, errores, resultado };
  }

  /** Actualiza el nombre legible de la sesión actual. */
  cambiarNombreSesion(nombre: string): void {
    this.estado.actualizar((ant) => ({ ...ant, nombreSesion: nombre }));
  }

  /** Reemplaza todos los parámetros (por ejemplo al cargar una sesión guardada). */
  cargarParametros(nombreSesion: string, parametros: ParametrosCircuito): void {
    this.estado.establecer(this.recalcular(nombreSesion, parametros));
  }

  /** Actualiza parcialmente los parámetros del circuito y recalcula intervalos. */
  actualizar(parcial: Partial<ParametrosCircuito>): void {
    this.estado.actualizar((ant) => {
      const nuevos: ParametrosCircuito = { ...ant.parametros, ...parcial };
      return this.recalcular(ant.nombreSesion, nuevos);
    });
  }

  /**
   * Cambia el sistema entre monofásico y trifásico ajustando la tensión nominal sugerida
   * solo si estaba en el valor típico previo (220 V ↔ 380 V).
   */
  cambiarSistema(sistema: SistemaElectrico): void {
    const actual = this.estado.obtener().parametros;
    let tensionNominalV = actual.tensionNominalV;
    if (sistema === 'trifasico' && tensionNominalV === 220) {
      tensionNominalV = 380;
    } else if (sistema === 'monofasico' && tensionNominalV === 380) {
      tensionNominalV = 220;
    }
    this.actualizar({ sistema, tensionNominalV });
  }

  /** Cambia el material conductor (cobre/aluminio) aplicando las constantes vigentes en Ajustes. */
  cambiarMaterial(material: MaterialConductor): void {
    const constantesMaterial = this.obtenerConstantes(material);
    this.actualizar({ material, constantesMaterial });
  }

  /** Sincroniza las constantes del material activo cuando el usuario las edita en Ajustes. */
  sincronizarConstantesMaterial(): void {
    const material = this.estado.obtener().parametros.material;
    this.actualizar({ constantesMaterial: this.obtenerConstantes(material) });
  }

  /** Establece la sección de fase en mm² (entrada independiente). */
  establecerSeccionFase(mm2: number): void {
    this.actualizar({ seccionFaseMm2: mm2 });
  }

  /** Establece la sección de neutro en mm² (entrada independiente). */
  establecerSeccionNeutro(mm2: number): void {
    this.actualizar({ seccionNeutroMm2: mm2 });
  }

  /** Establece la sección de tierra (PE) en mm² (entrada independiente). */
  establecerSeccionTierra(mm2: number): void {
    this.actualizar({ seccionTierraMm2: mm2 });
  }

  /** Restablece los parámetros al caso inicial por defecto. */
  restablecer(): void {
    const iniciales = crearParametrosCircuitoIniciales();
    this.estado.establecer(
      this.recalcular('Circuito principal', {
        ...iniciales,
        constantesMaterial: this.obtenerConstantes(iniciales.material),
      }),
    );
  }
}
