import { describe, expect, it } from 'vitest';
import {
  calcularDecimalesSegunIncertidumbre,
  formatearCentroMasMenosAr,
  formatearRangoIntervaloAr,
  parsearNumeroAr,
} from '../../src/model/core/formato.js';
import { crearIntervalo } from '../../src/model/core/intervalo.js';
import { UMBRALES_DECISION_DEFECTO } from '../../src/model/core/tipos.js';
import {
  crearJuegosPuentesIniciales,
  registrarCalibracionPuente,
} from '../../src/model/modulos/lazo-caida/puentes.js';
import {
  actualizarFilaTabla,
  cambiarVerificacionTabla,
  crearTablasNormativasIniciales,
} from '../../src/model/modulos/lazo-caida/tablas.js';

describe('Formato es-AR, calibración de puentes y tablas normativas versionadas', () => {
  it('formatea números e intervalos en es-AR con cifras significativas coherentes', () => {
    expect(calcularDecimalesSegunIncertidumbre(0.015)).toBe(3); // primer dígito 1 => 2 cifras sig.
    expect(calcularDecimalesSegunIncertidumbre(0.045)).toBe(2); // primer dígito 4 => 1 cifra sig.
    expect(formatearRangoIntervaloAr(crearIntervalo(0.41, 0.43), 'Ω')).toBe('[0,410; 0,430] Ω');
    expect(formatearCentroMasMenosAr(crearIntervalo(0.38, 0.46), 'Ω')).toBe('0,42 ± 0,04 Ω');
    expect(parsearNumeroAr('2,5')).toBe(2.5);
    expect(parsearNumeroAr('0.42')).toBe(0.42);
    expect(parsearNumeroAr('1.250,5')).toBe(1250.5);
    expect(parsearNumeroAr('abc')).toBeNull();
  });

  it('registra calibraciones de puentes, conserva historial y alerta cuando se aleja del original', () => {
    const puente = crearJuegosPuentesIniciales()[0];
    expect(puente).toBeDefined();
    if (!puente) return;

    const primera = registrarCalibracionPuente(
      puente,
      [0.02, 0.021, 0.019],
      'Barra cobre taller',
      '2026-03-01T10:00:00.000Z',
      UMBRALES_DECISION_DEFECTO,
    );
    expect(primera.puente.historial).toHaveLength(1);
    expect(primera.deriva.alertaDeriva).toBe(false);

    // Ahora el contacto empeora a ~0,065 Ω (se alejó > 0,02 Ω y > 15 %)
    const segunda = registrarCalibracionPuente(
      primera.puente,
      [0.064, 0.066, 0.065],
      'Barra cobre taller',
      '2026-04-01T10:00:00.000Z',
      UMBRALES_DECISION_DEFECTO,
    );
    expect(segunda.puente.historial).toHaveLength(2);
    expect(segunda.deriva.alertaDeriva).toBe(true);
    expect(segunda.deriva.mensaje).toContain('revisar mordazas');
  });

  it('inicia todas las tablas normativas como "a_verificar" sin límites AEA inventados y versiona cambios', () => {
    const tablas = crearTablasNormativasIniciales();
    expect(tablas.every((t) => t.estado === 'a_verificar')).toBe(true);

    const tablaLimites = tablas.find((t) => t.id === 'limites-caida-tension');
    expect(tablaLimites).toBeDefined();
    if (!tablaLimites) return;
    expect(tablaLimites.filas.every((f) => f.valor === null)).toBe(true);

    const editada = actualizarFilaTabla(
      tablaLimites,
      'iluminacion',
      3,
      'Cargado por usuario desde ejemplar AEA 90364',
      '2026-05-01T12:00:00.000Z',
    );
    expect(editada.version).toBe(2);
    expect(editada.filas.find((f) => f.clave === 'iluminacion')?.valor).toBe(3);

    const verificada = cambiarVerificacionTabla(
      editada,
      'verificado_usuario',
      'AEA 90364-7-770 (ejemplar propio verificado)',
      '2026-05-01T12:05:00.000Z',
    );
    expect(verificada.version).toBe(3);
    expect(verificada.estado).toBe('verificado_usuario');
  });
});
