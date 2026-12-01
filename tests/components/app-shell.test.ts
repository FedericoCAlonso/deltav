import { describe, expect, it, vi } from 'vitest';
import '../../src/view/app-shell.js';
import type { IebaAppShell } from '../../src/view/app-shell.js';

describe('Componente raíz ieba-app', () => {
  it('renderiza el título y el módulo activo, y muestra snackbar al haber actualización', async () => {
    const elemento = document.createElement('ieba-app') as IebaAppShell;
    document.body.appendChild(elemento);
    await elemento.updateComplete;

    expect(elemento.shadowRoot?.textContent).toContain('Calculadora eléctrica IEBA');
    expect(elemento.shadowRoot?.textContent).toContain('Lazo y caída de tensión');

    const aplicar = vi.fn();
    elemento.mostrarActualizacionDisponible(aplicar);
    await elemento.updateComplete;

    const boton = elemento.shadowRoot?.querySelector<HTMLButtonElement>('.btn-actualizar');
    expect(boton).not.toBeNull();
    boton?.click();
    expect(aplicar).toHaveBeenCalledTimes(1);

    elemento.remove();
  });
});
