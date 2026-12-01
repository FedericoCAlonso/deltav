import { expect, test } from '@playwright/test';

test.describe('PWA offline y seguridad (Hito 1)', () => {
  test('carga sin pedidos externos, instala Service Worker y funciona 100 % en modo avión', async ({
    page,
    context,
  }) => {
    const solicitudesExternas: string[] = [];
    const erroresConsola: string[] = [];

    page.on('request', (solicitud) => {
      const url = solicitud.url();
      if (!url.startsWith('http://127.0.0.1:4173') && !url.startsWith('data:')) {
        solicitudesExternas.push(url);
      }
    });

    page.on('console', (mensaje) => {
      if (mensaje.type() === 'error') {
        erroresConsola.push(mensaje.text());
      }
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Calculadora eléctrica IEBA' })).toBeVisible();

    // Espera a que el Service Worker quede activo y controlando la página
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });

    // Verifica que el manifiesto esté disponible y contenga ícono maskable
    const manifest = await page.evaluate(async () => {
      const resp = await fetch('./manifest.webmanifest');
      return resp.json() as Promise<{ icons: Array<{ purpose?: string }> }>;
    });
    expect(manifest.icons.some((icono) => icono.purpose === 'maskable')).toBe(true);

    // Simula modo avión (sin red) y recarga completa
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Calculadora eléctrica IEBA' })).toBeVisible();
    await context.setOffline(false);

    expect(solicitudesExternas).toEqual([]);
    expect(erroresConsola).toEqual([]);
  });
});
