import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

/**
 * Ruta opcional a Chromium del sistema cuando no se descargó el binario de Playwright.
 */
const rutaChromiumSistema = [
  '/snap/bin/chromium',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
].find((ruta) => existsSync(ruta));

/**
 * Configuración de Playwright para pruebas E2E incluyendo verificación en modo offline.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env['CI']),
  retries: process.env['CI'] ? 2 : 0,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    serviceWorkers: 'allow',
    launchOptions:
      rutaChromiumSistema && !process.env['PLAYWRIGHT_USE_BUNDLED']
        ? { executablePath: rutaChromiumSistema }
        : {},
  },
  projects: [
    {
      name: 'movil-compacto',
      use: {
        ...devices['Pixel 7'],
      },
    },
  ],
  webServer: {
    command: 'npm run preview',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env['CI'],
    timeout: 60_000,
  },
});
