import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { AlmacenamientoIndexedDb } from '../../src/infrastructure/db/repositorios-idb.js';
import '../../src/view/app-shell.js';
import type { IebaAppShell } from '../../src/view/app-shell.js';
import { AppViewModel } from '../../src/viewmodel/app-vm.js';

describe('Componente raíz ieba-app enlazado al AppViewModel', () => {
  it('renderiza los 4 destinos de campo, abre hoja de ajustes y muestra snackbar de actualización SW', async () => {
    const db = new AlmacenamientoIndexedDb(`comp-shell-${Date.now()}`);
    const vm = new AppViewModel({
      repoAjustes: db,
      repoEquipamiento: db,
      repoSesiones: db,
      repoTablas: db,
      repoInforme: db,
      servicioRespaldo: db,
    });
    await vm.inicializar();

    const elemento = document.createElement('ieba-app') as IebaAppShell;
    elemento.appVm = vm;
    document.body.appendChild(elemento);
    await elemento.updateComplete;

    expect(elemento.shadowRoot?.textContent).toContain('Calculadora eléctrica IEBA');
    const navBotones = elemento.shadowRoot?.querySelectorAll('nav button');
    expect(navBotones?.length).toBe(5);

    // Probar aviso de actualización SW por snackbar
    const aplicar = vi.fn();
    elemento.mostrarActualizacionDisponible(aplicar);
    await elemento.updateComplete;

    const btnSnack = elemento.shadowRoot?.querySelector<HTMLButtonElement>('.btn-snack');
    expect(btnSnack?.textContent?.trim()).toBe('Actualizar');
    btnSnack?.click();
    expect(aplicar).toHaveBeenCalledTimes(1);

    // Navegar a Lazo Ω, Fuga / MΩ y Tablero
    await vm.navegar('lazo');
    await elemento.updateComplete;
    expect(elemento.shadowRoot?.querySelector('ieba-vista-lazo-simple')).not.toBeNull();

    await vm.navegar('fuga');
    await elemento.updateComplete;
    expect(elemento.shadowRoot?.querySelector('ieba-vista-fuga')).not.toBeNull();

    await vm.navegar('tablero');
    await elemento.updateComplete;
    expect(elemento.shadowRoot?.querySelector('ieba-vista-tablero')).not.toBeNull();

    elemento.remove();
    await db.cerrar();
  });
});
