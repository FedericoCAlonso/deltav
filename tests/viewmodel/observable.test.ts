import { describe, expect, it, vi } from 'vitest';
import { EstadoObservable } from '../../src/viewmodel/observable.js';

describe('EstadoObservable (en Node sin DOM)', () => {
  it('notifica suscriptores ante cambios y permite cancelar la suscripción', () => {
    const estado = new EstadoObservable({ contador: 0 });
    const espia = vi.fn();

    const cancelar = estado.suscribir(espia);
    estado.actualizar((ant) => ({ contador: ant.contador + 1 }));
    expect(espia).toHaveBeenCalledTimes(1);
    expect(estado.obtener().contador).toBe(1);

    cancelar();
    estado.actualizar((ant) => ({ contador: ant.contador + 1 }));
    expect(espia).toHaveBeenCalledTimes(1);
    expect(estado.obtener().contador).toBe(2);
  });

  it('no dispara notificaciones cuando la referencia no cambia', () => {
    const inicial = { texto: 'sin cambios' };
    const estado = new EstadoObservable(inicial);
    const espia = vi.fn();

    estado.suscribir(espia);
    estado.establecer(inicial);
    expect(espia).not.toHaveBeenCalled();
  });
});
