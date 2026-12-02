import { etiquetaZonaInterpretacion } from '../model/core/tipos.js';
import type {
  EntradaInformeObra,
  RepositorioInforme,
  TipoEntradaInforme,
} from '../model/repositorios/interfaces.js';
import type { NotificarSnackbar } from './equipamiento-vm.js';
import { EstadoObservable } from './observable.js';

/**
 * Estado observable del cuaderno de Obra / Informe.
 */
export interface EstadoInformeVm {
  /** Nombre editable de la obra o cliente actual. */
  readonly nombreObra: string;
  /** Lista de verificaciones y cálculos guardados para el informe. */
  readonly entradas: readonly EntradaInformeObra[];
}

/**
 * Etiqueta legible del tipo de medición registrada en el informe.
 */
function etiquetaTipo(tipo: TipoEntradaInforme): string {
  switch (tipo) {
    case 'caida_tension':
      return 'Caída de tensión (V/A)';
    case 'lazo_continuidad':
      return 'Lazo / Continuidad (Ω)';
    case 'pat_lazo_zs':
      return 'PAT TT / Lazo Z_s (Ω)';
    case 'fuga_pinza':
      return 'Fuga con pinza (mA)';
    case 'megohmetro':
      return 'Aislación megóhmetro (MΩ)';
    case 'diferencial_id':
      return 'Ensayo diferencial (ms/mA)';
  }
}

/**
 * ViewModel del cuaderno de Obra / Informe: acumula mediciones desde las 3 herramientas
 * y genera un texto limpio en `es-AR` listo para copiar a WhatsApp, correo o protocolo.
 */
export class InformeViewModel {
  /** Almacén observable del informe. */
  readonly estado = new EstadoObservable<EstadoInformeVm>({
    nombreObra: 'Obra actual',
    entradas: [],
  });

  private readonly repo: RepositorioInforme;
  private readonly notificar: NotificarSnackbar;

  /** Construye el ViewModel del informe de obra. */
  constructor(repo: RepositorioInforme, notificar: NotificarSnackbar) {
    this.repo = repo;
    this.notificar = notificar;
  }

  /** Carga las entradas guardadas desde IndexedDB. */
  async cargar(): Promise<void> {
    const entradas = await this.repo.listarEntradasInforme();
    const obraReciente = entradas[0]?.obra ?? this.estado.obtener().nombreObra;
    this.estado.establecer({ nombreObra: obraReciente, entradas });
  }

  /** Cambia el nombre de la obra o cliente. */
  cambiarNombreObra(nombre: string): void {
    this.estado.actualizar((ant) => ({ ...ant, nombreObra: nombre }));
  }

  /** Agrega una nueva medición o cálculo al cuaderno de obra. */
  async agregarEntrada(
    datos: Omit<EntradaInformeObra, 'id' | 'obra' | 'fechaIso'>,
  ): Promise<EntradaInformeObra> {
    const obra = this.estado.obtener().nombreObra.trim() || 'Obra actual';
    const entrada: EntradaInformeObra = {
      ...datos,
      id: `inf-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      obra,
      fechaIso: new Date().toISOString(),
    };
    await this.repo.guardarEntradaInforme(entrada);
    const entradas = await this.repo.listarEntradasInforme();
    this.estado.actualizar((ant) => ({ ...ant, entradas }));
    this.notificar(`Guardado en informe: ${entrada.sector}.`);
    return entrada;
  }

  /** Elimina una entrada ofreciendo Deshacer por snackbar. */
  async eliminarEntrada(id: string): Promise<void> {
    const eliminada = this.estado.obtener().entradas.find((e) => e.id === id);
    if (!eliminada) return;
    await this.repo.eliminarEntradaInforme(id);
    const entradas = await this.repo.listarEntradasInforme();
    this.estado.actualizar((ant) => ({ ...ant, entradas }));
    this.notificar(`Se quitó «${eliminada.sector}» del informe.`, 'Deshacer', () => {
      void (async () => {
        await this.repo.guardarEntradaInforme(eliminada);
        const restauradas = await this.repo.listarEntradasInforme();
        this.estado.actualizar((ant) => ({ ...ant, entradas: restauradas }));
      })();
    });
  }

  /** Genera un informe en texto plano limpio listo para copiar y pegar. */
  generarTextoInforme(): string {
    const { nombreObra, entradas } = this.estado.obtener();
    const fecha = new Date().toLocaleDateString('es-AR');
    if (entradas.length === 0) {
      return `Informe eléctrico — ${nombreObra} (${fecha})\nSin mediciones registradas todavía.`;
    }
    const lineas: string[] = [
      `INFORME DE VERIFICACIÓN ELÉCTRICA — ${nombreObra}`,
      `Fecha: ${fecha} · Generado con Calculadora eléctrica IEBA (offline)`,
      '--------------------------------------------------',
    ];
    for (const e of entradas) {
      const estado = e.zona ? etiquetaZonaInterpretacion(e.zona) : 'Cálculo de diseño';
      lineas.push(
        `• ${e.sector} [${etiquetaTipo(e.tipo)}]`,
        `  Resultado: ${e.valorPrincipal} (${estado})`,
        `  Datos: ${e.datosEntrada}`,
        `  Nota: ${e.conclusion}`,
      );
    }
    lineas.push(
      '--------------------------------------------------',
      'Nota técnica: estos contrastes orientan el diagnóstico y no sustituyen protocolos reglamentarios AEA 90364.',
    );
    return lineas.join('\n');
  }
}
