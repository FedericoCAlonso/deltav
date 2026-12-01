import { expect, test } from '@playwright/test';

test.describe('PWA offline, seguridad CSP y adaptación Material 3', () => {
  test('carga sin pedidos externos, instala Service Worker, cumple objetivos táctiles y funciona 100 % en modo avión', async ({
    page,
    context,
  }) => {
    const solicitudesExternas: string[] = [];
    const erroresConsola: string[] = [];

    page.on('request', (solicitud) => {
      const url = solicitud.url();
      if (
        !url.startsWith('http://127.0.0.1:4173') &&
        !url.startsWith('data:') &&
        !url.startsWith('blob:')
      ) {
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

    // Verifica que el build de producción incluye la política CSP estricta sin bloqueos
    const cspMeta = await page
      .locator('meta[http-equiv="Content-Security-Policy"]')
      .getAttribute('content');
    expect(cspMeta).toContain("script-src 'self'");
    expect(cspMeta).toContain("style-src 'self'");

    // Verifica objetivos táctiles mínimos (>= 48 px en navegación y >= 56 px en botón primario)
    const cajaPrimario = await page
      .getByRole('button', { name: 'Ir a medir lazo →' })
      .boundingBox();
    expect(cajaPrimario).not.toBeNull();
    expect(cajaPrimario?.height ?? 0).toBeGreaterThanOrEqual(56);

    const cajaNav = await page.getByRole('button', { name: 'Medición' }).boundingBox();
    expect(cajaNav).not.toBeNull();
    expect(cajaNav?.height ?? 0).toBeGreaterThanOrEqual(48);

    // Espera Service Worker activo
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });

    // Manifiesto con ícono maskable
    const manifest = await page.evaluate(async () => {
      const resp = await fetch('./manifest.webmanifest');
      return resp.json() as Promise<{ icons: Array<{ purpose?: string }> }>;
    });
    expect(manifest.icons.some((icono) => icono.purpose === 'maskable')).toBe(true);

    // Modo avión: recarga y navegación entre pantallas sin conexión
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Calculadora eléctrica IEBA' })).toBeVisible();
    await page.getByRole('button', { name: 'Ajustes' }).click();
    await expect(
      page.getByRole('heading', { name: 'Tablas normativas (AEA 90364)' }),
    ).toBeVisible();
    await context.setOffline(false);

    // Verifica adaptación a riel lateral en ventana expandida (>= 600 px)
    await page.setViewportSize({ width: 960, height: 720 });
    const cajaRail = await page.locator('nav[aria-label="Navegación principal"]').boundingBox();
    expect(cajaRail).not.toBeNull();
    expect(cajaRail?.width ?? 999).toBeLessThan(140);

    expect(solicitudesExternas).toEqual([]);
    expect(erroresConsola).toEqual([]);
  });
});
