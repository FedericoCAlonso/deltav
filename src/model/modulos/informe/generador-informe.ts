import { etiquetaZonaInterpretacion } from '../../core/tipos.js';
import type {
  EntradaInformeObra,
  PerfilProfesionalInforme,
  TipoEntradaInforme,
} from '../../repositorios/interfaces.js';

/**
 * Formato de salida elegible en la pantalla de Informe en 1 toque.
 * - `cliente_whatsapp`: breve, claro y orientado a propietario/consorcio.
 * - `tecnico_completo`: memoria técnica completa con normas, instrumental e incertidumbres.
 * - `borrador_srt900`: borrador ordenado por rubros compatibles con Res. SRT 900/15 y AEA 90364-6.
 */
export type FormatoSalidaInforme = 'cliente_whatsapp' | 'tecnico_completo' | 'borrador_srt900';

/**
 * Valores iniciales vacíos y editables para el perfil profesional de informes.
 */
export const PERFIL_PROFESIONAL_INICIAL: PerfilProfesionalInforme = Object.freeze({
  nombreProfesional: '',
  matricula: '',
  esquemaConexion: 'TT',
  direccionObra: '',
  instrumentalYCalibracion: '',
});

/**
 * Paquete completo necesario para generar cualquiera de las salidas del informe.
 */
export interface DatosGeneracionInforme {
  /** Nombre de la obra o cliente. */
  readonly nombreObra: string;
  /** Entradas filtradas de la obra (o todas las seleccionadas). */
  readonly entradas: readonly EntradaInformeObra[];
  /** Datos del profesional, matrícula, dirección y calibración de instrumental. */
  readonly perfil: PerfilProfesionalInforme;
  /** Fecha ISO de emisión del reporte. */
  readonly fechaIso: string;
  /** Resumen del estado actual de verificación de las tablas AEA 90364. */
  readonly resumenTablasAea: string;
}

/**
 * Devuelve la etiqueta legible en español del tipo de registro del informe.
 */
export function etiquetaTipoEntradaInforme(tipo: TipoEntradaInforme): string {
  switch (tipo) {
    case 'caida_tension':
      return 'Caída de tensión (V/A)';
    case 'lazo_continuidad':
      return 'Lazo / Continuidad sin tensión (Ω)';
    case 'pat_lazo_zs':
      return 'PAT TT / Lazo Z_s en servicio (Ω)';
    case 'fuga_pinza':
      return 'Fuga con pinza (mA)';
    case 'megohmetro':
      return 'Aislación megóhmetro (MΩ)';
    case 'diferencial_id':
      return 'Ensayo de diferencial (ms/mA)';
    case 'tablero_protecciones':
      return 'Tablero, ITM, Balance o Térmica';
  }
}

/**
 * Devuelve la norma de referencia por defecto asociada a cada herramienta de la calculadora.
 */
export function normaPorDefectoParaTipo(tipo: TipoEntradaInforme): string {
  switch (tipo) {
    case 'caida_tension':
      return 'UNE-HD 60364-5-52 / Guía-Anexo-BT 2 · AEA 90364 (límites editables)';
    case 'lazo_continuidad':
      return 'IEC 60228 / IEC 61557-4 / GUM · AEA 90364-6';
    case 'pat_lazo_zs':
      return 'IEC 60364-4-41 / IEC 61557-3 y -5 · AEA 90364 / Res. SRT 900/15';
    case 'fuga_pinza':
      return 'IEC 61008-1 / IEC 60364-6 (rampa 0,5–1,0·IΔn)';
    case 'megohmetro':
      return 'IEC 60364-6 / IEC 61557-2 · AEA 90364-6 (ref. editable)';
    case 'diferencial_id':
      return 'IEC 61008-1 / IEC 61557-6 · AEA 90364 / Res. SRT 900/15';
    case 'tablero_protecciones':
      return 'IEC 60364-4-43 / IEC 60898-1 / IEC 60909 / Ref. NFPA 70B · AEA 90364';
  }
}

/** Formatea una fecha ISO en formato argentino `dd/mm/aaaa`. */
function formatearFechaAr(fechaIso: string): string {
  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) return fechaIso.slice(0, 10);
  return fecha.toLocaleDateString('es-AR');
}

/** Encabezado común con los datos del profesional solo si el usuario completó los campos. */
function lineasEncabezadoProfesional(
  perfil: PerfilProfesionalInforme,
  incluirEsquema: boolean,
): string[] {
  const lineas: string[] = [];
  if (perfil.direccionObra.trim()) {
    lineas.push(`Dirección: ${perfil.direccionObra.trim()}`);
  }
  if (perfil.nombreProfesional.trim() || perfil.matricula.trim()) {
    const mat = perfil.matricula.trim() ? ` (Mat. ${perfil.matricula.trim()})` : '';
    lineas.push(`Profesional: ${perfil.nombreProfesional.trim() || 'No especificado'}${mat}`);
  }
  if (incluirEsquema) {
    lineas.push(`Esquema de conexión a tierra: ${perfil.esquemaConexion}`);
  }
  if (perfil.instrumentalYCalibracion.trim()) {
    lineas.push(`Instrumental / Calibración: ${perfil.instrumentalYCalibracion.trim()}`);
  }
  return lineas;
}

/**
 * Genera un resumen claro y breve en texto plano para enviar por WhatsApp al cliente o consorcio.
 */
export function generarTextoClienteWhatsapp(datos: DatosGeneracionInforme): string {
  const fecha = formatearFechaAr(datos.fechaIso);
  if (datos.entradas.length === 0) {
    return `Resumen eléctrico — ${datos.nombreObra} (${fecha})\nSin verificaciones registradas todavía.`;
  }

  const lineas: string[] = [
    `RESUMEN DE VERIFICACIÓN ELÉCTRICA — ${datos.nombreObra}`,
    `Fecha: ${fecha}`,
    ...lineasEncabezadoProfesional(datos.perfil, false),
    '----------------------------------------',
  ];

  for (const e of datos.entradas) {
    const estado = e.zona ? etiquetaZonaInterpretacion(e.zona) : 'Cálculo de diseño';
    lineas.push(`• ${e.sector}: ${e.valorPrincipal}`);
    lineas.push(`  Estado: ${estado}`);
    lineas.push(`  Detalle: ${e.conclusion}`);
  }

  lineas.push(
    '----------------------------------------',
    'Nota: este resumen orienta el estado relevado en obra; las intervenciones y verificaciones definitivas deben encuadrarse en AEA 90364.',
  );
  return lineas.join('\n');
}

/**
 * Genera un informe técnico completo con trazabilidad de norma, instrumental, estado de tablas AEA
 * y advertencias metrológicas de campo.
 */
export function generarTextoTecnicoCompleto(datos: DatosGeneracionInforme): string {
  const fecha = formatearFechaAr(datos.fechaIso);
  if (datos.entradas.length === 0) {
    return `INFORME TÉCNICO ELÉCTRICO — ${datos.nombreObra} (${fecha})\nSin registros cargados.`;
  }

  const lineas: string[] = [
    `INFORME TÉCNICO DE VERIFICACIÓN Y DISEÑO ELÉCTRICO`,
    `Obra / Cliente: ${datos.nombreObra}`,
    `Fecha: ${fecha} · Generado offline con Calculadora eléctrica IEBA`,
    ...lineasEncabezadoProfesional(datos.perfil, true),
    `Estado de tablas AEA 90364: ${datos.resumenTablasAea}`,
    '==================================================',
  ];

  for (const e of datos.entradas) {
    const estado = e.zona ? etiquetaZonaInterpretacion(e.zona) : 'Cálculo de diseño';
    lineas.push(
      `• ${e.sector} [${etiquetaTipoEntradaInforme(e.tipo)}]`,
      `  Resultado: ${e.valorPrincipal} (${estado})`,
      `  Datos: ${e.datosEntrada}`,
      `  Norma: ${e.normaReferencia ?? normaPorDefectoParaTipo(e.tipo)}`,
    );
    if (e.instrumentoUsado) {
      lineas.push(`  Instrumento: ${e.instrumentoUsado}`);
    }
    if (e.estadoTablasAea) {
      lineas.push(`  Tablas AEA: ${e.estadoTablasAea}`);
    }
    if (e.advertenciasCampo && e.advertenciasCampo.length > 0) {
      lineas.push(`  Advertencias de campo: ${e.advertenciasCampo.join(' | ')}`);
    }
    lineas.push(`  Conclusión: ${e.conclusion}`);
  }

  lineas.push(
    '==================================================',
    'Declaración de honestidad metrológica: los veredictos expresan compatibilidad estadística con incertidumbre propagada; no reemplazan protocolos legales firmados.',
  );
  return lineas.join('\n');
}

/**
 * Genera un borrador de campo ordenado por rubros compatibles con Res. SRT 900/15 y AEA 90364-6
 * (PAT, continuidad PE, aislación, diferenciales y caída de tensión).
 */
export function generarBorradorSrt900(datos: DatosGeneracionInforme): string {
  const fecha = formatearFechaAr(datos.fechaIso);
  const lineas: string[] = [
    `BORRADOR DE CAMPO — PROTOCOLO DE MEDICIONES (ESTILO RES. SRT 900/15 / AEA 90364-6)`,
    `Obra / Establecimiento: ${datos.nombreObra}`,
    `Fecha de relevamiento: ${fecha}`,
    ...lineasEncabezadoProfesional(datos.perfil, true),
    `Estado de tablas locales AEA 90364: ${datos.resumenTablasAea}`,
    '==================================================',
  ];

  const secciones: readonly {
    readonly titulo: string;
    readonly tipos: readonly TipoEntradaInforme[];
  }[] = [
    {
      titulo: '1. PUESTA A TIERRA (PAT) E IMPEDANCIA DE LAZO (Z_s)',
      tipos: ['pat_lazo_zs'],
    },
    {
      titulo: '2. CONTINUIDAD DE CONDUCTORES DE PROTECCIÓN (PE) Y LAZO (Ω)',
      tipos: ['lazo_continuidad'],
    },
    {
      titulo: '3. ENSAYO DE INTERRUPTORES DIFERENCIALES (ID — ms / mA)',
      tipos: ['diferencial_id'],
    },
    {
      titulo: '4. RESISTENCIA DE AISLACIÓN (MΩ) Y CORRIENTES DE FUGA (mA)',
      tipos: ['megohmetro', 'fuga_pinza'],
    },
    {
      titulo: '5. CAÍDA DE TENSIÓN, PROTECCIONES Y TABLERO',
      tipos: ['caida_tension', 'tablero_protecciones'],
    },
  ];

  for (const sec of secciones) {
    const items = datos.entradas.filter((e) => sec.tipos.includes(e.tipo));
    lineas.push('', sec.titulo);
    if (items.length === 0) {
      lineas.push('  (Sin mediciones cargadas en esta sección)');
      continue;
    }
    for (const e of items) {
      const estado = e.zona ? etiquetaZonaInterpretacion(e.zona) : 'Diseño';
      lineas.push(
        `  - ${e.sector} | ${e.valorPrincipal} | ${estado}`,
        `    Parámetros: ${e.datosEntrada}`,
        `    Norma: ${e.normaReferencia ?? normaPorDefectoParaTipo(e.tipo)}`,
        `    Observación: ${e.conclusion}`,
      );
    }
  }

  lineas.push(
    '',
    '==================================================',
    'AVISO OBLIGATORIO: Este borrador asiste la carga de datos en obra y NO sustituye el Protocolo oficial SRT 900/15 ni la firma de un profesional matriculado. Verificar límites vigentes en AEA 90364.',
  );
  return lineas.join('\n');
}

/** Escapa un campo de texto para CSV separado por punto y coma (`;`, Excel `es-AR`). */
function escaparCsv(valor: string): string {
  const limpio = valor.replace(/\r?\n/g, ' ');
  if (limpio.includes(';') || limpio.includes('"') || limpio.includes(',')) {
    return `"${limpio.replace(/"/g, '""')}"`;
  }
  return limpio;
}

/**
 * Genera una exportación CSV con BOM UTF-8 y separador `;` (compatible con Excel en español Argentina).
 */
export function generarCsvInforme(datos: DatosGeneracionInforme): string {
  const cabeceras = [
    'Fecha',
    'Obra',
    'Sector',
    'Tipo',
    'Resultado',
    'Estado',
    'Datos',
    'Norma',
    'Instrumento',
    'Tablas AEA',
    'Conclusión',
  ];
  const filas: string[] = [cabeceras.map(escaparCsv).join(';')];

  for (const e of datos.entradas) {
    const estado = e.zona ? etiquetaZonaInterpretacion(e.zona) : 'Diseño';
    filas.push(
      [
        formatearFechaAr(e.fechaIso),
        e.obra,
        e.sector,
        etiquetaTipoEntradaInforme(e.tipo),
        e.valorPrincipal,
        estado,
        e.datosEntrada,
        e.normaReferencia ?? normaPorDefectoParaTipo(e.tipo),
        e.instrumentoUsado ?? '',
        e.estadoTablasAea ?? datos.resumenTablasAea,
        e.conclusion,
      ]
        .map(escaparCsv)
        .join(';'),
    );
  }

  return `\uFEFF${filas.join('\n')}`;
}

/**
 * Despacha la generación de texto según el formato de salida elegido por el usuario.
 */
export function generarTextoSegunFormato(
  formato: FormatoSalidaInforme,
  datos: DatosGeneracionInforme,
): string {
  switch (formato) {
    case 'cliente_whatsapp':
      return generarTextoClienteWhatsapp(datos);
    case 'tecnico_completo':
      return generarTextoTecnicoCompleto(datos);
    case 'borrador_srt900':
      return generarBorradorSrt900(datos);
  }
}
