/**
 * Estado de verificación normativa de una tabla editable.
 * Ninguna tabla nace marcada como normativa oficial de AEA 90364 hasta que el usuario la carga o confirma.
 */
export type EstadoVerificacionTabla = 'a_verificar' | 'verificado_usuario';

/**
 * Identificador de las tablas normativas y de catálogo soportadas en la arquitectura.
 */
export type IdTablaNormativa =
  | 'secciones-comerciales'
  | 'limites-caida-tension'
  | 'ampacidades-referencia'
  | 'factores-correccion';

/**
 * Fila genérica editable dentro de una tabla normativa versionada.
 */
export interface FilaTablaNormativa {
  /** Clave estable de la fila. */
  readonly clave: string;
  /** Etiqueta descriptiva (por ejemplo «2,5 mm²», «Circuito de iluminación»). */
  readonly etiqueta: string;
  /** Valor numérico principal, o `null` cuando queda pendiente de carga por el usuario. */
  readonly valor: number | null;
  /** Unidad física asociada (por ejemplo `'mm²'`, `'%'`, `'A'`). */
  readonly unidad: string;
  /** Observación o condición de aplicación. */
  readonly nota: string;
}

/**
 * Tabla editable y versionada con trazabilidad explícita de fuente y verificación.
 */
export interface TablaNormativaVersionada {
  /** Identificador único de la tabla. */
  readonly id: IdTablaNormativa;
  /** Título visible para el electricista. */
  readonly nombre: string;
  /** Número de versión incremental cada vez que el usuario la modifica o verifica. */
  readonly version: number;
  /** Fecha ISO de la última modificación o verificación. */
  readonly fechaModificacionIso: string;
  /** Fuente documental declarada por el usuario (por ejemplo «AEA 90364-7-770, tabla ...»). */
  readonly fuente: string;
  /** Marca explícita de estado: «a_verificar» hasta confirmación del usuario. */
  readonly estado: EstadoVerificacionTabla;
  /** Notas adicionales del electricista. */
  readonly notas: string;
  /** Filas de datos editables. */
  readonly filas: readonly FilaTablaNormativa[];
}

/**
 * Secciones métricas normalizadas comerciales (mm²) usadas en los chips de selección rápida.
 * Corresponden a serie métrica IEC 60228; su aplicabilidad mínima por circuito debe verificarse en AEA 90364.
 */
export const SECCIONES_NORMALIZADAS_MM2: readonly number[] = Object.freeze([
  1.5, 2.5, 4, 6, 10, 16, 25, 35, 50,
]);

/**
 * Genera el conjunto inicial de tablas versionadas SIN inventar valores normativos de AEA 90364.
 * Todas nacen con `estado: 'a_verificar'` y campo `fuente` pendiente de carga/confirmación.
 * @param fechaIso Fecha ISO de inicialización.
 * @returns Lista inmutable de tablas iniciales.
 */
export function crearTablasNormativasIniciales(
  fechaIso = '2026-01-01T00:00:00.000Z',
): readonly TablaNormativaVersionada[] {
  return [
    {
      id: 'secciones-comerciales',
      nombre: 'Secciones de conductores (catálogo métrico)',
      version: 1,
      fechaModificacionIso: fechaIso,
      fuente: 'Catálogo métrico IEC 60228 — verificar secciones mínimas por circuito en AEA 90364',
      estado: 'a_verificar',
      notas: 'Los valores representan secciones comerciales estándar, no mínimos normativos.',
      filas: SECCIONES_NORMALIZADAS_MM2.map((s) => ({
        clave: `s-${s}`,
        etiqueta: `${s.toString().replace('.', ',')} mm²`,
        valor: s,
        unidad: 'mm²',
        nota: 'Confirmar aplicación según tipo de circuito en AEA 90364.',
      })),
    },
    {
      id: 'limites-caida-tension',
      nombre: 'Límites de caída de tensión (AEA 90364 — a cargar)',
      version: 1,
      fechaModificacionIso: fechaIso,
      fuente:
        'A verificar — cargar límite y referencia exacta desde tu ejemplar vigente de AEA 90364',
      estado: 'a_verificar',
      notas: 'No se precargan límites normativos inventados. Cargalos y confirmá la fuente.',
      filas: [
        {
          clave: 'iluminacion',
          etiqueta: 'Circuitos de iluminación',
          valor: null,
          unidad: '%',
          nota: 'Ingresar límite aplicable según AEA 90364.',
        },
        {
          clave: 'tomacorrientes',
          etiqueta: 'Circuitos de tomacorrientes / usos generales',
          valor: null,
          unidad: '%',
          nota: 'Ingresar límite aplicable según AEA 90364.',
        },
        {
          clave: 'fuerza-motriz',
          etiqueta: 'Fuerza motriz / arranque',
          valor: null,
          unidad: '%',
          nota: 'Ingresar límite en régimen y arranque según AEA 90364.',
        },
      ],
    },
    {
      id: 'ampacidades-referencia',
      nombre: 'Ampacidades por sección (futuro módulo Diseño)',
      version: 1,
      fechaModificacionIso: fechaIso,
      fuente:
        'A verificar — cargar desde tabla correspondiente de AEA 90364 según método de instalación',
      estado: 'a_verificar',
      notas: 'Reservada para futuros módulos. Sin valores normativos precargados.',
      filas: [
        {
          clave: 'iz-1-5',
          etiqueta: '1,5 mm² Cu',
          valor: null,
          unidad: 'A',
          nota: 'Cargar Iz según canalización y aislación.',
        },
        {
          clave: 'iz-2-5',
          etiqueta: '2,5 mm² Cu',
          valor: null,
          unidad: 'A',
          nota: 'Cargar Iz según canalización y aislación.',
        },
        {
          clave: 'iz-4',
          etiqueta: '4 mm² Cu',
          valor: null,
          unidad: 'A',
          nota: 'Cargar Iz según canalización y aislación.',
        },
      ],
    },
    {
      id: 'factores-correccion',
      nombre: 'Factores de corrección (temperatura / agrupamiento)',
      version: 1,
      fechaModificacionIso: fechaIso,
      fuente: 'A verificar — cargar desde AEA 90364',
      estado: 'a_verificar',
      notas: 'Reservada para módulos de diseño.',
      filas: [
        {
          clave: 'kt-temp',
          etiqueta: 'Factor por temperatura ambiente',
          valor: null,
          unidad: 'adim.',
          nota: 'Cargar valor según tabla AEA 90364.',
        },
        {
          clave: 'ka-agrup',
          etiqueta: 'Factor por agrupamiento',
          valor: null,
          unidad: 'adim.',
          nota: 'Cargar valor según cantidad de circuitos.',
        },
      ],
    },
  ];
}

/**
 * Actualiza el valor y nota de una fila de tabla normativa, incrementando su versión.
 * @param tabla Tabla original.
 * @param claveFila Clave de la fila a modificar.
 * @param nuevoValor Nuevo valor numérico (o `null`).
 * @param nuevaNota Nota opcional actualizada.
 * @param fechaIso Fecha ISO de la edición.
 * @returns Nueva instancia de la tabla con versión incrementada.
 */
export function actualizarFilaTabla(
  tabla: TablaNormativaVersionada,
  claveFila: string,
  nuevoValor: number | null,
  nuevaNota: string | undefined,
  fechaIso: string,
): TablaNormativaVersionada {
  return {
    ...tabla,
    version: tabla.version + 1,
    fechaModificacionIso: fechaIso,
    filas: tabla.filas.map((fila) =>
      fila.clave === claveFila
        ? {
            ...fila,
            valor: nuevoValor,
            nota: nuevaNota ?? fila.nota,
          }
        : fila,
    ),
  };
}

/**
 * Marca una tabla como verificada por el usuario o vuelve a estado «a_verificar»,
 * registrando la fuente documental e incrementando la versión.
 * @param tabla Tabla a actualizar.
 * @param estado Nuevo estado de verificación.
 * @param fuente Fuente documental declarada.
 * @param fechaIso Fecha ISO del cambio.
 * @returns Nueva instancia versionada de la tabla.
 */
export function cambiarVerificacionTabla(
  tabla: TablaNormativaVersionada,
  estado: EstadoVerificacionTabla,
  fuente: string,
  fechaIso: string,
): TablaNormativaVersionada {
  return {
    ...tabla,
    version: tabla.version + 1,
    fechaModificacionIso: fechaIso,
    fuente: fuente.trim() || tabla.fuente,
    estado,
  };
}
