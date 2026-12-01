import './view/styles/tokens-m3.css';
import './view/styles/base.css';
import './view/app-shell.js';
import { solicitarAlmacenamientoPersistente } from './infrastructure/pwa/almacenamiento.js';
import { registrarServiceWorker } from './infrastructure/pwa/registro-sw.js';

/**
 * Inicializa la PWA: solicita almacenamiento persistente y registra el Service Worker
 * enlazando el aviso de actualización con el shell principal.
 */
async function iniciarAplicacion(): Promise<void> {
  await solicitarAlmacenamientoPersistente();

  await registrarServiceWorker((controlador) => {
    const shell = document.querySelector('ieba-app');
    shell?.mostrarActualizacionDisponible(controlador.aplicarActualizacion);
  });
}

void iniciarAplicacion();
