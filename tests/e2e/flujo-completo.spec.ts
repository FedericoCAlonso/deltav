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

test.describe('Flujo directo de una sola pantalla — Caída ΔV, Lazo Ω, Fuga/Megóhmetro e Informe', () => {
  test('contrasta caída de tensión, verifica lazo con 1 lectura, evalúa megóhmetro y arma informe offline', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByText('Caída de tensión esperada')).toBeVisible();
    // Verificar ayuda contextual accesible en 1 toque y atajo por problema
    await page.getByRole('button', { name: 'Ayuda y guía de uso' }).click();
    await expect(page.locator('ieba-vista-ayuda')).toContainText('Estás en: 1. Caída ΔV');
    await page
      .getByRole('button', { name: /Salta el disyuntor y quiero saber si es fuga/ })
      .click();
    await expect(page.locator('ieba-vista-fuga')).toBeVisible();
    await page.getByRole('button', { name: 'Caída ΔV' }).click();

    // Verificar resumen normativo IEC 60364-5-52 visible en lenguaje claro y alternar tipo de cable
    await expect(page.locator('ieba-vista-caida')).toContainText('Cable mínimo sugerido');
    await page.getByRole('button', { name: /Tipo de cable/ }).click();
    await expect(page.locator('ieba-vista-caida')).toContainText('XLPE 90 °C');

    // 1. Caída ΔV: pasar a «Tablero vs Boca», ingresar 220 V y 210 V con 10 A -> fuera de lo esperado
    await page.getByRole('button', { name: 'Tablero vs Boca' }).click();
    await page.getByRole('button', { name: /Tensión boca/ }).click();
    await ingresarConTecladoPropio(page, '210');
    await expect(page.locator('ieba-vista-caida')).toContainText('Claramente fuera');
    await page.getByRole('button', { name: /Guardar en informe/ }).click();

    // Verificar aviso honesto de cadena aguas arriba en «Misma boca»
    await page.getByRole('button', { name: 'Misma boca' }).click();
    await expect(page.locator('ieba-vista-caida')).toContainText('cadena aguas arriba');

    // 2. Lazo Ω: ingresar 1 sola lectura de 0,44 Ω y ver veredicto + largo equivalente en 1 pantalla
    await page.getByRole('button', { name: 'Lazo Ω' }).click();
    await page.getByRole('button', { name: /Lectura medida/ }).click();
    await ingresarConTecladoPropio(page, '0,44');
    await expect(page.locator('ieba-vista-lazo-simple')).toContainText('Equivale a');
    // Verificar linealidad R(x) accesible en desplegable y submodo Tierra y Lazo
    await page.getByText('¿Dónde está el empalme flojo? Medir varias bocas').click();
    await page.getByRole('button', { name: '+ Agregar boca' }).click();
    await expect(page.locator('ieba-vista-lazo-simple')).toContainText('Boca 1');
    await page.getByRole('button', { name: /Guardar en informe/ }).click();

    await page.getByRole('button', { name: /PAT \/ Lazo/ }).click();
    await expect(page.locator('ieba-vista-lazo-simple')).toContainText('Puesta a tierra RA (TT)');

    // 3. Fuga / Megóhmetro / Diferencial (ID): probar fondo >1000 MΩ, pérdida en Neutro-Tierra y PASA/NO PASA
    await page.getByRole('button', { name: 'Fuga / ID' }).click();
    await page.getByRole('button', { name: /Megóhmetro/ }).click();
    await page.getByRole('button', { name: '>1000 MΩ' }).click();
    await page.getByRole('button', { name: /Neutro – Tierra/ }).click();
    await ingresarConTecladoPropio(page, '0,2');
    await expect(page.locator('ieba-vista-fuga')).toContainText(
      'Baja aislación entre Neutro y Tierra',
    );
    await page.getByRole('button', { name: /Guardar en informe/ }).click();

    await page.getByRole('button', { name: 'Diferencial (ID)', exact: true }).click();
    await expect(page.locator('ieba-vista-fuga')).toContainText('Ensayo diferencial IΔn = 30 mA');
    await page.getByRole('button', { name: 'Tipo A', exact: true }).click();
    await page.getByRole('button', { name: 'Abre OK', exact: true }).click();
    await page.getByRole('button', { name: 'No disparó', exact: true }).click();
    await page.getByRole('button', { name: /1 × I.*\(0°\)/ }).click();
    await ingresarConTecladoPropio(page, '22');
    await page.getByRole('button', { name: /1 × I.*\(180°\)/ }).click();
    await ingresarConTecladoPropio(page, '26');
    await expect(page.locator('ieba-vista-fuga')).toContainText('PASA');

    // 3b. Tablero: verificar método constructivo IEC, subíndices reales, Balance / kVAr y Calor (ΔT)
    await page.getByRole('button', { name: 'Tablero', exact: true }).click();
    await expect(page.locator('ieba-vista-tablero')).toContainText('Coordinación Cable–ITM');
    await expect(page.locator('ieba-vista-tablero sub').first()).toBeVisible();
    await expect(page.locator('ieba-vista-tablero')).not.toContainText('I_z');
    await page.getByLabel('Método constructivo de instalación').selectOption('D1');
    await expect(page.locator('ieba-vista-tablero')).toContainText('Temp. suelo');
    await page.getByRole('button', { name: /Balance \/ kVAr/ }).click();
    await expect(page.locator('ieba-vista-tablero')).toContainText('Balance trifásico');
    await page.getByRole('button', { name: /Calor \(ΔT\)/ }).click();
    await expect(page.locator('ieba-vista-tablero')).toContainText('Emisividad');

    // 4. Informe: verificar que los 3 registros quedaron persistidos con trazabilidad y salidas profesionales
    await page.getByRole('button', { name: 'Informe', exact: true }).click();
    await expect(page.locator('ieba-vista-informe')).toContainText('Toma cocina');
    await expect(page.locator('ieba-vista-informe')).toContainText('Línea principal');
    await expect(page.locator('ieba-vista-informe')).toContainText('Circuito tomas');
    await expect(page.locator('ieba-vista-informe')).toContainText('IEC');
    await page.getByRole('button', { name: 'SRT 900/15' }).click();
    await expect(page.getByRole('button', { name: 'PDF / Imprimir' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'CSV' })).toBeVisible();

    // Cambiar tema en 1 toque desde Top App Bar y verificar persistencia tras recarga
    await page.getByRole('button', { name: 'Cambiar a tema oscuro' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro');
  });
});
