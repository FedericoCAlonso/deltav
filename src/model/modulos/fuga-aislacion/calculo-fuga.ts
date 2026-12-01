import { formatearNumeroAr, formatearRangoIntervaloAr } from '../../core/formato.js';
import { crearIntervalo, type Intervalo } from '../../core/intervalo.js';
import {
  etiquetaZonaInterpretacion,
  type EntradaTransparencia,
  type HipotesisMedicion,
  type ZonaInterpretacion,
} from '../../core/tipos.js';

/**
 * Sensibilidades nominales habituales de interruptores diferenciales (en mA).
 */
export type SensibilidadDiferencialMa = 10 | 30 | 100 | 300;

/**
 * Tensión continua nominal de ensayo en megóhmetros de instalación (en V).
 */
export type TensionEnsayoMegohmetroV = 250 | 500 | 1000;

/**
 * Datos de entrada para evaluar corriente diferencial / fuga medida con pinza en servicio.
 */
export interface EntradaFugaPinza {
  /** Sensibilidad nominal IΔn del interruptor diferencial (por ejemplo 30 mA). */
  readonly sensibilidadMa: SensibilidadDiferencialMa;
  /** Modo de toma: abrazando conductores activos juntos (`directa`) o restando fase y neutro (`resta`). */
  readonly modoPinza: 'directa' | 'resta';
  /** Lectura directa en mA abrazando fase y neutro juntos. */
  readonly fugaDirectaMa: number;
  /** Corriente medida en fase (A), usada si `modoPinza === 'resta'`. */
  readonly corrienteFaseA?: number;
  /** Corriente medida en neutro (A), usada si `modoPinza === 'resta'`. */
  readonly corrienteNeutroA?: number;
  /** Incertidumbre estimada de la pinza en mA (en modo resta es mucho mayor que con pinza de fuga). */
  readonly incertidumbreMa?: number;
}

/**
 * Resultado del análisis de corriente de fuga en vivo frente a la ventana del diferencial.
 */
export interface ResultadoFugaPinza {
  /** Intervalo estimado de corriente diferencial en mA. */
  readonly fugaIntervaloMa: Intervalo;
  /** Porcentaje central respecto a IΔn (%). */
  readonly porcentajeDeSensibilidad: number;
  /** Ventana típica de disparo de un diferencial estándar: [0,5·IΔn; 1,0·IΔn] en mA. */
  readonly rampaDisparoMa: Intervalo;
  /** Clasificación honesta en 3 zonas. */
  readonly zona: ZonaInterpretacion;
  /** Rótulo legible de la zona. */
  readonly etiquetaZona: string;
  /** Explicación directa en español llano. */
  readonly resumen: string;
  /** Hipótesis y siguiente medición concreta. */
  readonly hipotesis: readonly HipotesisMedicion[];
  /** Fórmulas y supuestos visibles bajo demanda. */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Lectura individual de resistencia de aislación en MΩ (admite fondo de escala `> límite / OL`).
 */
export interface LecturaAislacionPar {
  /** Valor numérico leído en MΩ. */
  readonly valorMohm: number;
  /** Indica si el megóhmetro marcó «mayor que fondo de escala» (OL / > máx). */
  readonly mayorQueEscala: boolean;
}

/**
 * Entrada para contrastar mediciones de aislación con megóhmetro (circuito desenergizado).
 */
export interface EntradaAislacionMegohmetro {
  /** Tensión continua de ensayo seleccionada en el instrumento (250, 500 o 1000 V). */
  readonly tensionEnsayoV: TensionEnsayoMegohmetroV;
  /** Lectura entre Línea y Tierra (PE), o null si aún no se midió. */
  readonly lineaTierra: LecturaAislacionPar | null;
  /** Lectura entre Neutro y Tierra (PE), o null si aún no se midió. */
  readonly neutroTierra: LecturaAislacionPar | null;
  /** Lectura entre Línea y Neutro, o null si aún no se midió. */
  readonly lineaNeutro: LecturaAislacionPar | null;
  /**
   * Umbral mínimo de referencia editable por el usuario (en MΩ).
   * Se etiqueta explícitamente como «a verificar en AEA 90364» hasta confirmación del usuario.
   */
  readonly referenciaMinimaMohm: number;
  /** Estado de verificación del umbral por parte del usuario. */
  readonly referenciaVerificadaUsuario: boolean;
}

/**
 * Resultado del contraste de aislación con megóhmetro.
 */
export interface ResultadoAislacionMegohmetro {
  /** Peor par detectado (nombre y valor en MΩ), o null si no se cargó ninguna lectura. */
  readonly peorPar: { readonly nombre: string; readonly lectura: LecturaAislacionPar } | null;
  /** Zona honesta de interpretación (null si aún no hay lecturas). */
  readonly zona: ZonaInterpretacion | null;
  /** Etiqueta de la zona. */
  readonly etiquetaZona: string;
  /** Resumen claro en español indicando qué par revisar. */
  readonly resumen: string;
  /** Hipótesis técnicas con la siguiente medición para acorralar la pérdida. */
  readonly hipotesis: readonly HipotesisMedicion[];
  /** Detalle transparente de valores y supuestos. */
  readonly transparencia: EntradaTransparencia;
}

/**
 * Evalúa una lectura de corriente diferencial con pinza frente a la sensibilidad IΔn del diferencial.
 * @param entrada Datos medidos con pinza.
 * @returns Diagnóstico honesto frente a la rampa de disparo [0,5·IΔn; 1,0·IΔn].
 */
export function evaluarFugaPinza(entrada: EntradaFugaPinza): ResultadoFugaPinza {
  const iDelta = entrada.sensibilidadMa;
  const valorCentralMa =
    entrada.modoPinza === 'resta'
      ? Math.abs((entrada.corrienteFaseA ?? 0) - (entrada.corrienteNeutroA ?? 0)) * 1000
      : Math.max(0, entrada.fugaDirectaMa);

  // En modo resta de dos lecturas en amperios la incertidumbre es alta (~30 mA); abrazando juntos es baja (~0,5 mA)
  const uMa =
    entrada.incertidumbreMa ??
    (entrada.modoPinza === 'resta'
      ? Math.max(15, valorCentralMa * 0.15)
      : Math.max(0.5, valorCentralMa * 0.03));

  const fugaIntervaloMa = crearIntervalo(Math.max(0, valorCentralMa - uMa), valorCentralMa + uMa);
  const rampaDisparoMa = crearIntervalo(0.5 * iDelta, iDelta);
  const umbralHolgadoMa = 0.3 * iDelta;
  const porcentajeDeSensibilidad = (valorCentralMa / iDelta) * 100;

  let zona: ZonaInterpretacion;
  const hipotesis: HipotesisMedicion[] = [];

  if (fugaIntervaloMa.max <= umbralHolgadoMa) {
    zona = 'compatible';
    hipotesis.push({
      titulo: 'Corriente diferencial baja respecto a la sensibilidad del diferencial',
      explicacion: `El valor medido (${formatearRangoIntervaloAr(fugaIntervaloMa, 'mA', 1)}) queda por debajo del 30 % de IΔn (${formatearNumeroAr(umbralHolgadoMa, 1)} mA).`,
      siguienteMedicion:
        'Si el diferencial dispara de forma intermitente (lluvia, arranque de motor o termotanque), medir en el momento en que entra ese consumo o ensayar aislación con megóhmetro sin tensión.',
    });
  } else if (fugaIntervaloMa.min >= 0.5 * iDelta) {
    zona = 'claramente_fuera';
    hipotesis.push(
      {
        titulo: 'Fuga permanente dentro de la zona de disparo del diferencial',
        explicacion: `Un diferencial de ${iDelta} mA puede disparar legítimamente a partir de ${formatearNumeroAr(0.5 * iDelta, 1)} mA (50 % de IΔn).`,
        siguienteMedicion:
          'Manteniendo la pinza abrazando L+N en cabecera, bajar las térmicas seccionales una por una para identificar en qué circuito cae la lectura.',
      },
      {
        titulo: 'Pérdida de aislación en artefacto conectado o en el cableado',
        explicacion:
          'Una vez identificado el circuito, la fuga puede venir de un equipo enchufado (resistencia calefactora, fuente) o de humedad en cajas.',
        siguienteMedicion:
          'Desenchufar todas las cargas de ese circuito, cortar tensión y medir aislación L-PE y N-PE con megóhmetro a 500 V.',
      },
    );
  } else {
    zona = 'no_concluyente';
    hipotesis.push({
      titulo:
        entrada.modoPinza === 'resta'
          ? 'Incertidumbre alta al restar I_L e I_N por separado'
          : 'Fuga intermedia cercana al umbral del 50 % de IΔn',
      explicacion:
        entrada.modoPinza === 'resta'
          ? 'Restar dos lecturas en amperios tiene mucho margen de error frente a miliamperios.'
          : 'Una fuga entre 30 % y 50 % de IΔn deja poco margen: cualquier transitorio o filtro EMC adicional puede hacer saltar el diferencial.',
      siguienteMedicion:
        entrada.modoPinza === 'resta'
          ? 'Abrazar Fase y Neutro JUNTOS dentro de la misma mordaza de una pinza miliamperimétrica de fugas.'
          : 'Medir cada circuito derivado abrazando su par L+N por separado para ver si la fuga está repartida en muchos filtros o concentrada en uno solo.',
    });
  }

  const etiquetaZona = etiquetaZonaInterpretacion(zona);
  const resumen =
    zona === 'compatible'
      ? `Fuga medida ${formatearRangoIntervaloAr(fugaIntervaloMa, 'mA', 1)} (${formatearNumeroAr(porcentajeDeSensibilidad, 0)} % de ${iDelta} mA): margen holgado debajo de la rampa de disparo (${formatearRangoIntervaloAr(rampaDisparoMa, 'mA', 0)}).`
      : zona === 'no_concluyente'
        ? `Fuga medida ${formatearRangoIntervaloAr(fugaIntervaloMa, 'mA', 1)} (${formatearNumeroAr(porcentajeDeSensibilidad, 0)} % de ${iDelta} mA): zona intermedia o con incertidumbre alta.`
        : `Fuga medida ${formatearRangoIntervaloAr(fugaIntervaloMa, 'mA', 1)} (${formatearNumeroAr(porcentajeDeSensibilidad, 0)} % de ${iDelta} mA): alcanza la rampa de disparo del diferencial (${formatearRangoIntervaloAr(rampaDisparoMa, 'mA', 0)}).`;

  const transparencia: EntradaTransparencia = {
    titulo: 'Evaluación de corriente diferencial en servicio',
    formula: 'Rampa típica de disparo: [0,5 · IΔn; 1,0 · IΔn];  Margen holgado: < 0,3 · IΔn',
    valoresUsados: [
      { nombre: 'Sensibilidad IΔn', valor: `${iDelta} mA` },
      { nombre: 'Fuga estimada', valor: formatearRangoIntervaloAr(fugaIntervaloMa, 'mA', 1) },
      { nombre: 'Rampa de disparo', valor: formatearRangoIntervaloAr(rampaDisparoMa, 'mA', 1) },
    ],
    supuestos: [
      'Una corriente diferencial baja en un instante no garantiza aislación sana si hay humedad o artefactos desconectados en ese momento.',
    ],
  };

  return {
    fugaIntervaloMa,
    porcentajeDeSensibilidad,
    rampaDisparoMa,
    zona,
    etiquetaZona,
    resumen,
    hipotesis,
    transparencia,
  };
}

/**
 * Evalúa las lecturas de resistencia de aislación medidas con megóhmetro (circuito sin tensión)
 * frente al umbral editable del usuario.
 * @param entrada Tensión de ensayo, lecturas por par y referencia mínima editable.
 * @returns Diagnóstico honesto indicando qué par presenta pérdida y cómo seccionar el circuito.
 */
export function evaluarAislacionMegohmetro(
  entrada: EntradaAislacionMegohmetro,
): ResultadoAislacionMegohmetro {
  const paresCargados: Array<{ readonly nombre: string; readonly lectura: LecturaAislacionPar }> =
    [];
  if (entrada.lineaTierra) {
    paresCargados.push({ nombre: 'Línea y Tierra', lectura: entrada.lineaTierra });
  }
  if (entrada.neutroTierra) {
    paresCargados.push({ nombre: 'Neutro y Tierra', lectura: entrada.neutroTierra });
  }
  if (entrada.lineaNeutro) {
    paresCargados.push({ nombre: 'Línea y Neutro', lectura: entrada.lineaNeutro });
  }

  const notaReferencia = entrada.referenciaVerificadaUsuario
    ? `Umbral confirmado por usuario (${formatearNumeroAr(entrada.referenciaMinimaMohm, 2)} MΩ)`
    : `Referencia orientativa editable (${formatearNumeroAr(entrada.referenciaMinimaMohm, 2)} MΩ — a verificar según AEA 90364)`;

  if (paresCargados.length === 0) {
    return {
      peorPar: null,
      zona: null,
      etiquetaZona: 'Pendiente de lectura',
      resumen:
        'Ingresá al menos una lectura en MΩ (con el circuito desenergizado y cargas desconectadas).',
      hipotesis: [],
      transparencia: {
        titulo: 'Ensayo de aislación con megóhmetro',
        formula: 'Comparación de cada par medido (MΩ) frente a referencia mínima editable',
        valoresUsados: [
          { nombre: 'Tensión de ensayo', valor: `${entrada.tensionEnsayoV} V CC` },
          { nombre: 'Referencia', valor: notaReferencia },
        ],
        supuestos: [
          'El ensayo debe realizarse sin tensión y desconectando artefactos electrónicos para no dañarlos ni falsear L-N.',
        ],
      },
    };
  }

  paresCargados.sort((a, b) => a.lectura.valorMohm - b.lectura.valorMohm);
  const peor = paresCargados[0] ?? null;
  const minRef = Math.max(0.05, entrada.referenciaMinimaMohm);

  // Banda de incertidumbre del ±15 % alrededor del umbral para lecturas borde o afectadas por humedad
  const cotaSuperiorDudosa = minRef * 2;
  const valorPeor = peor?.lectura.valorMohm ?? 0;
  const esFondoEscala = peor?.lectura.mayorQueEscala ?? false;

  let zona: ZonaInterpretacion;
  const hipotesis: HipotesisMedicion[] = [];

  if ((esFondoEscala && valorPeor >= minRef) || valorPeor >= cotaSuperiorDudosa) {
    zona = 'compatible';
    hipotesis.push({
      titulo: 'Aislación medida por encima de la referencia configurada',
      explicacion: `El menor valor registrado fue ${esFondoEscala ? '> ' : ''}${formatearNumeroAr(valorPeor, 2)} MΩ en ${peor?.nombre ?? ''} a ${entrada.tensionEnsayoV} V.`,
      siguienteMedicion:
        'Si existía disparo de diferencial, ensayar también la aislación interna de los artefactos desenchufados entre sus espigas y masa.',
    });
  } else if (valorPeor < minRef * 0.85) {
    zona = 'claramente_fuera';
    if (peor?.nombre === 'Neutro y Tierra') {
      hipotesis.push({
        titulo: 'Baja aislación entre Neutro y Tierra',
        explicacion:
          'Una pérdida N–PE explica disparos del diferencial incluso con los interruptores unipolares apagados, cuando circula retorno por neutro.',
        siguienteMedicion:
          'Abrir una caja intermedia del circuito, desacoplar el empalme de neutro y volver a medir hacia tablero y hacia el fondo para acotar la mitad con pérdida.',
      });
    } else if (peor?.nombre === 'Línea y Tierra') {
      hipotesis.push({
        titulo: 'Baja aislación entre Línea y Tierra',
        explicacion:
          'Compatible con aislación lastimada contra cañería/caja metálica o ingreso de humedad en una boca o luminaria.',
        siguienteMedicion:
          'Separar retornos de llaves de efecto y seccionar el circuito en la caja central para identificar qué rama cae en MΩ.',
      });
    } else {
      hipotesis.push({
        titulo: 'Baja aislación entre Línea y Neutro (¿quedó alguna carga conectada?)',
        explicacion:
          'Entre L y N cualquier lámpara, fuente, timbre o piloto olvidado cierra circuito y hace caer la lectura a casi cero.',
        siguienteMedicion:
          'Confirmar que no quede ningún artefacto, fuente LED ni fotocélula conectada en el tramo antes de concluir pérdida entre conductores activos.',
      });
    }
  } else {
    zona = 'no_concluyente';
    hipotesis.push({
      titulo: 'Valor cercano al umbral de referencia o influido por humedad/extensión',
      explicacion: `La lectura en ${peor?.nombre ?? ''} (${formatearNumeroAr(valorPeor, 2)} MΩ) está próxima a la referencia (${formatearNumeroAr(minRef, 2)} MΩ). En tendidos largos o húmedos la resistencia total baja al sumar tramos en paralelo.`,
      siguienteMedicion:
        'Verificar el valor mínimo aplicable en AEA 90364 para esta tensión de ensayo y medir seccionando ramas para ver si un tramo puntual concentra la caída.',
    });
  }

  const etiquetaZona = etiquetaZonaInterpretacion(zona);
  const textoPeor = `${peor?.lectura.mayorQueEscala ? '>' : ''}${formatearNumeroAr(valorPeor, 2)} MΩ en ${peor?.nombre ?? ''}`;
  const resumen =
    zona === 'compatible'
      ? `Menor lectura: ${textoPeor} (${entrada.tensionEnsayoV} V) — compatible con la referencia configurada (${formatearNumeroAr(minRef, 2)} MΩ).`
      : zona === 'no_concluyente'
        ? `Menor lectura: ${textoPeor} (${entrada.tensionEnsayoV} V) — cercana al umbral configurado (${formatearNumeroAr(minRef, 2)} MΩ).`
        : `Menor lectura: ${textoPeor} (${entrada.tensionEnsayoV} V) — por debajo de la referencia configurada (${formatearNumeroAr(minRef, 2)} MΩ).`;

  const transparencia: EntradaTransparencia = {
    titulo: 'Contraste de resistencia de aislación (Megóhmetro)',
    formula: 'R_min_medida = mín(R_L-PE, R_N-PE, R_L-N) vs R_ref editable',
    valoresUsados: [
      { nombre: 'Tensión de ensayo', valor: `${entrada.tensionEnsayoV} V CC` },
      ...paresCargados.map((p) => ({
        nombre: p.nombre,
        valor: `${p.lectura.mayorQueEscala ? '> ' : ''}${formatearNumeroAr(p.lectura.valorMohm, 2)} MΩ`,
      })),
      { nombre: 'Referencia usada', valor: notaReferencia },
    ],
    supuestos: [
      'Circuito completamente desenergizado y cargas electrónicas desconectadas.',
      'El umbral de referencia es editable y debe contrastarse con AEA 90364.',
    ],
  };

  return {
    peorPar: peor,
    zona,
    etiquetaZona,
    resumen,
    hipotesis,
    transparencia,
  };
}
