import './view/styles/tokens-m3.css';
import './view/styles/base.css';
import './view/app-shell.js';
import { AlmacenamientoIndexedDb } from './infrastructure/db/repositorios-idb.js';
import { solicitarAlmacenamientoPersistente } from './infrastructure/pwa/almacenamiento.js';
import { registrarServiceWorker } from './infrastructure/pwa/registro-sw.js';
import { ControladorPantallaActiva } from './infrastructure/pwa/wake-lock.js';
import { AppViewModel } from './viewmodel/app-vm.js';

/**
 * Ensambla las capas MVVM (Model + IndexedDB + ViewModel + View Lit) e inicia los servicios PWA.
 */
async function iniciarAplicacion(): Promise<void> {
  const almacenamiento = new AlmacenamientoIndexedDb();
  const wakeLock = new ControladorPantallaActiva();

  const appVm = new AppViewModel({
    repoAjustes: almacenamiento,
    repoEquipamiento: almacenamiento,
    repoSesiones: almacenamiento,
    repoTablas: almacenamiento,
    repoInforme: almacenamiento,
    servicioRespaldo: almacenamiento,
    servicioPantallaActiva: wakeLock,
  });

  const shell = document.querySelector('ieba-app');
  if (shell) {
    shell.appVm = appVm;
  }

  await appVm.inicializar();

  const persistencia = await solicitarAlmacenamientoPersistente();
  appVm.establecerAlmacenamientoPersistente(persistencia.persistente);

  if (import.meta.env.PROD) {
    await registrarServiceWorker((controlador) => {
      appVm.notificarActualizacionSw(controlador.aplicarActualizacion);
    });
  }
}

void iniciarAplicacion();
