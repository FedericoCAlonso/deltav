import { expect, test, type Page } from '@playwright/test';

/**
 * Helper E2E para ingresar un valor en el teclado numérico propio anclado abajo.
 */
async function ingresarConTecladoPropio(page: Page, textoAr: string): Promise<void> {
  const dialogo = page.getByRole('dialog', { name: /Teclado numérico/ });
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole('button', { name: 'Limpiar valor' }).click();
  for (const caracter of textoAr) {
    if (caracter === ',') {
      await dialogo.getByRole('button', { name: 'Coma decimal' }).click();
    } else {
      await dialogo.getByRole('button', { name: caracter, exact: true }).click();
    }
  }
  await dialogo.getByRole('button', { name: 'Confirmar' }).click();
}

test.describe('Flujo completo en obra — Circuito, Medición guiada, Equipamiento y Ajustes', () => {
  test('calcula caso de referencia, ejecuta flujo guiado de 3 pares, despeja conductores y verifica ajustes', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Esperado según circuito' })).toBeVisible();

    // 1. Configurar caso de referencia: 2,5 mm² Cu, 30 m (mín y máx), 20 °C (mín y máx), 10 A, 220 V
    await page.getByRole('button', { name: /Largo mínimo/ }).click();
    await ingresarConTecladoPropio(page, '30');
    await page.getByRole('button', { name: /Largo máximo/ }).click();
    await ingresarConTecladoPropio(page, '30');
    await page.getByRole('button', { name: /Temp\. ambiente máx/ }).click();
    await ingresarConTecladoPropio(page, '20');

    // Verifica resultado exacto de referencia (0,42 Ω y 4,20 V)
    await expect(page.locator('ieba-vista-circuito')).toContainText('0,42 Ω');
    await expect(page.locator('ieba-vista-circuito')).toContainText('4,20 V');

    // Abre panel de transparencia y verifica fórmulas visibles
    await page.getByRole('button', { name: 'Fórmulas y supuestos' }).click();
    await expect(page.getByText('R_i(T) = (ρ_20 · L / S_i)')).toBeVisible();
    await page.getByRole('button', { name: 'Cerrar' }).click();

    // Seleccionar tierra 1,5 mm² (< 2,5 mm²) en el selector compacto de 3 conductores y verificar aviso
    await page.getByRole('button', { name: /Tierra \(PE\)/ }).click();
    const grupoTierra = page.getByRole('group', { name: 'Sección de Tierra (PE)' });
    await grupoTierra.getByRole('button', { name: '1,5', exact: true }).click();
    await expect(page.locator('ieba-vista-circuito')).toContainText(
      'menor que la de conductores activos',
    );

    // Volver tierra a 2,5 mm² y pasar a Medición guiada
    await grupoTierra.getByRole('button', { name: '2,5', exact: true }).click();
    await page.getByRole('button', { name: 'Ir a medir lazo →' }).click();

    // 2. Flujo guiado de medición desenergizada
    await page.getByRole('button', { name: 'Confirmar circuito desenergizado' }).click();
    await expect(page.getByText('✓ Circuito desenergizado verificado')).toBeVisible();

    // Paso 1 (Línea y Neutro): quitar puente para comparar directo y cargar 3 lecturas de 0,42 Ω
    await page.getByRole('button', { name: 'Siguiente paso →' }).click();
    await expect(page.getByRole('heading', { name: /Línea y Neutro/ })).toBeVisible();
    await page.getByLabel('Juego de puentes utilizado').selectOption('');
    await page.getByRole('button', { name: '+ Agregar lectura (Ω)' }).click();
    await ingresarConTecladoPropio(page, '0,42');
    await page.getByRole('button', { name: /Repetir/ }).click();
    await page.getByRole('button', { name: /Repetir/ }).click();

    // Paso 2 (Línea y Tierra)
    await page.getByRole('button', { name: 'Siguiente paso →' }).click();
    await expect(page.getByRole('heading', { name: /Línea y Tierra/ })).toBeVisible();
    await page.getByLabel('Juego de puentes utilizado').selectOption('');
    await page.getByRole('button', { name: '+ Agregar lectura (Ω)' }).click();
    await ingresarConTecladoPropio(page, '0,42');
    await page.getByRole('button', { name: /Repetir/ }).click();
    await page.getByRole('button', { name: /Repetir/ }).click();

    // Paso 3 (Neutro y Tierra)
    await page.getByRole('button', { name: 'Siguiente paso →' }).click();
    await expect(page.getByRole('heading', { name: /Neutro y Tierra/ })).toBeVisible();
    await page.getByLabel('Juego de puentes utilizado').selectOption('');
    await page.getByRole('button', { name: '+ Agregar lectura (Ω)' }).click();
    await ingresarConTecladoPropio(page, '0,42');
    await page.getByRole('button', { name: /Repetir/ }).click();
    await page.getByRole('button', { name: /Repetir/ }).click();

    // Paso 4 (Despeje individual y controles de coherencia)
    await page.getByRole('button', { name: 'Ver despeje →' }).click();
    await expect(page.getByRole('heading', { name: 'Despeje individual (3 sumas)' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Controles de coherencia' })).toBeVisible();
    await expect(page.locator('ieba-vista-medicion')).toContainText('0,210');

    // 3. Ir a Equipo y calibrar un juego de puentes
    await page.getByRole('button', { name: 'Equipo' }).click();
    await expect(page.getByRole('heading', { name: 'Perfil de instrumento' })).toBeVisible();
    await page.getByRole('button', { name: 'Calibrar sobre patrón' }).first().click();
    await page.getByRole('button', { name: '+ Agregar lectura (Ω)' }).click();
    await ingresarConTecladoPropio(page, '0,022');
    await page.getByRole('button', { name: 'Guardar calibración' }).click();
    await expect(page.getByRole('button', { name: 'Historial (1)' }).first()).toBeVisible();

    // 4. Ir a Ajustes: probar tema sol directo, mano izquierda, tablas "A verificar" y control en arco
    await page.getByRole('button', { name: 'Ajustes' }).click();
    await page.getByRole('button', { name: 'Sol directo (alto contraste)' }).click();
    const temaAplicado = await page.evaluate(() =>
      document.documentElement.getAttribute('data-tema'),
    );
    expect(temaAplicado).toBe('sol');

    await page.getByRole('button', { name: 'Mano izquierda' }).click();
    await expect(page.getByText('A verificar').first()).toBeVisible();

    // Probar banco de ensayo del control en arco experimental (desactivado por defecto)
    await expect(
      page.getByRole('button', { name: 'Control en arco en Medición: Desactivado' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Probar con arco' }).click();
    await expect(page.getByRole('slider', { name: 'Ensayo control en arco' })).toBeVisible();
    await page
      .locator('ieba-control-arco')
      .getByRole('button', { name: /Confirmar/ })
      .click();
    await expect(page.locator('ieba-vista-ajustes')).toContainText('Arco (1):');

    // Recargar y verificar persistencia en IndexedDB del tema «sol»
    await page.reload();
    const temaTrasRecarga = await page.evaluate(() =>
      document.documentElement.getAttribute('data-tema'),
    );
    expect(temaTrasRecarga).toBe('sol');
  });
});
