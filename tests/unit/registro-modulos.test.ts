import { describe, expect, it } from 'vitest';
import { MODULOS_REGISTRADOS, obtenerModulosActivos } from '../../src/model/modulos/registro.js';

describe('Registro modular de Calculadora eléctrica IEBA', () => {
  it('mantiene únicamente el módulo lazo-caida activo en v1', () => {
    const activos = obtenerModulosActivos();
    expect(activos).toHaveLength(1);
    expect(activos[0]?.id).toBe('lazo-caida');
  });

  it('reserva los módulos futuros en el catálogo sin activarlos', () => {
    const ids = MODULOS_REGISTRADOS.map((m) => m.id);
    expect(ids).toEqual(['lazo-caida', 'diseno', 'certificacion', 'deteccion-fallas']);
  });
});
