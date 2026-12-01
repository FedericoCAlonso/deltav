/**
 * Identificador único de cada módulo funcional de la Calculadora eléctrica IEBA.
 * La arquitectura admite sumar nuevos módulos sin acoplar el motor de v1.
 */
export type IdModulo = 'lazo-caida' | 'diseno' | 'certificacion' | 'deteccion-fallas';

/**
 * Estado de disponibilidad de un módulo en la versión actual de la aplicación.
 */
export type EstadoModulo = 'activo' | 'planificado';

/**
 * Descriptor declarativo de un módulo del sistema.
 */
export interface DescriptorModulo {
  /** Identificador estable del módulo. */
  readonly id: IdModulo;
  /** Nombre corto para navegación y encabezado. */
  readonly nombre: string;
  /** Descripción breve orientada al electricista en obra. */
  readonly descripcion: string;
  /** Indica si el módulo está habilitado en la v1 o reservado para futuras versiones. */
  readonly estado: EstadoModulo;
}

/**
 * Catálogo inmutable de módulos registrados en la arquitectura.
 * En v1 solo `lazo-caida` se encuentra activo.
 */
export const MODULOS_REGISTRADOS: readonly DescriptorModulo[] = Object.freeze([
  {
    id: 'lazo-caida',
    nombre: 'Lazo y caída de tensión',
    descripcion: 'Cálculo esperado por intervalos, medición de pares desenergizados y coherencia.',
    estado: 'activo',
  },
  {
    id: 'diseno',
    nombre: 'Diseño de circuitos',
    descripcion: 'Planificado para versiones posteriores sobre las tablas normativas verificadas.',
    estado: 'planificado',
  },
  {
    id: 'certificacion',
    nombre: 'Certificación y protocolos',
    descripcion: 'Planificado para registro estructurado de mediciones de verificación.',
    estado: 'planificado',
  },
  {
    id: 'deteccion-fallas',
    nombre: 'Detección de fallas',
    descripcion: 'Planificado para diagnóstico sistemático asistido por mediciones.',
    estado: 'planificado',
  },
]);

/**
 * Devuelve únicamente los módulos activos en la versión actual.
 * @returns Lista de descriptores activos.
 */
export function obtenerModulosActivos(): readonly DescriptorModulo[] {
  return MODULOS_REGISTRADOS.filter((modulo) => modulo.estado === 'activo');
}
