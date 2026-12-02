import { describe, expect, it, vi } from 'vitest';
import '../../src/view/components/chips-seccion.js';
import '../../src/view/components/control-arco.js';
import '../../src/view/components/panel-transparencia.js';
import '../../src/view/components/teclado-numerico.js';
import '../../src/view/pages/vista-ayuda.js';
import type { IebaControlArco } from '../../src/view/components/control-arco.js';
import type { IebaPanelTransparencia } from '../../src/view/components/panel-transparencia.js';
import type { IebaTecladoNumerico } from '../../src/view/components/teclado-numerico.js';
import type { IebaVistaAyuda } from '../../src/view/pages/vista-ayuda.js';

describe('Componentes táctiles de una sola mano (teclado numérico y control en arco)', () => {
  it('teclado numérico parsea coma decimal es-AR y emite el número al confirmar', async () => {
    const teclado = document.createElement('ieba-teclado-numerico') as IebaTecladoNumerico;
    teclado.etiqueta = 'Resistencia';
    teclado.unidad = 'Ω';
    teclado.abierto = true;
    document.body.appendChild(teclado);
    await teclado.updateComplete;

    const onConfirmar = vi.fn();
    teclado.addEventListener('confirmar', (ev) => {
      onConfirmar((ev as CustomEvent<{ valor: number }>).detail.valor);
    });

    const botones = Array.from(teclado.shadowRoot?.querySelectorAll('button') ?? []);
    const pulsar = (texto: string): void => {
      const btn = botones.find((b) => b.textContent?.trim() === texto);
      expect(btn).toBeDefined();
      btn?.click();
    };

    pulsar('0');
    pulsar(',');
    pulsar('4');
    pulsar('2');
    pulsar('Confirmar');

    expect(onConfirmar).toHaveBeenCalledWith(0.42);
    teclado.remove();
  });

  it('control en arco experimental expone semántica ARIA slider, responde a teclado y ofrece alternativa estándar', async () => {
    const arco = document.createElement('ieba-control-arco') as IebaControlArco;
    arco.etiqueta = 'Lectura en arco';
    arco.unidad = 'Ω';
    arco.min = 0;
    arco.max = 2;
    arco.paso = 0.01;
    arco.valor = 0.4;
    document.body.appendChild(arco);
    await arco.updateComplete;

    const slider = arco.shadowRoot?.querySelector<HTMLElement>('[role="slider"]');
    expect(slider).not.toBeNull();
    expect(slider?.getAttribute('aria-valuemin')).toBe('0');
    expect(slider?.getAttribute('aria-valuemax')).toBe('2');

    // Flecha derecha sube un paso (0,01), Shift+Flecha derecha aplica ajuste fino (0,001)
    slider?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await arco.updateComplete;
    expect(arco.valor).toBeCloseTo(0.41, 4);

    slider?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true }),
    );
    await arco.updateComplete;
    expect(arco.valor).toBeCloseTo(0.411, 4);

    const onUsarTeclado = vi.fn();
    arco.addEventListener('usar-teclado', onUsarTeclado);
    const btnAlt = Array.from(arco.shadowRoot?.querySelectorAll('button') ?? []).find((b) =>
      b.textContent?.includes('Usar teclado'),
    );
    expect(btnAlt).toBeDefined();
    btnAlt?.click();
    expect(onUsarTeclado).toHaveBeenCalledTimes(1);

    arco.remove();
  });

  it('renderiza subíndices y superíndices electrotécnicos reales en Ayuda y Panel de Transparencia', async () => {
    const ayuda = document.createElement('ieba-vista-ayuda') as IebaVistaAyuda;
    ayuda.destinoActual = 'tablero';
    document.body.appendChild(ayuda);
    await ayuda.updateComplete;

    expect(ayuda.shadowRoot?.querySelectorAll('sub').length ?? 0).toBeGreaterThan(10);
    expect(ayuda.shadowRoot?.querySelectorAll('sup').length ?? 0).toBeGreaterThan(2);
    expect(ayuda.shadowRoot?.textContent).not.toContain('I_z');
    expect(ayuda.shadowRoot?.textContent).not.toContain('R_A');
    ayuda.remove();

    const panel = document.createElement('ieba-panel-transparencia') as IebaPanelTransparencia;
    panel.entradas = [
      {
        titulo: 'Coordinación I_b ≤ I_n ≤ I_z',
        formula: 'I_z = I_z0 · k_t · k_a;  I²t ≤ k²S²;  R_A · I_Δn ≤ U_L',
        valoresUsados: [{ nombre: 'I_z', valor: '21,0 A' }],
        supuestos: ['Verifica Z_s,op con margen 2/3.'],
      },
    ];
    document.body.appendChild(panel);
    await panel.updateComplete;

    expect(panel.shadowRoot?.querySelectorAll('sub').length ?? 0).toBeGreaterThanOrEqual(8);
    expect(panel.shadowRoot?.querySelectorAll('sup').length ?? 0).toBeGreaterThanOrEqual(3);
    expect(panel.shadowRoot?.textContent).not.toContain('I_z');
    panel.remove();
  });
});
