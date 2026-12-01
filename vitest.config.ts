import { defineConfig } from 'vitest/config';

/**
 * Configuración de Vitest:
 * - Por defecto ejecuta en entorno Node puro para verificar que Model y ViewModel no usan DOM.
 * - Las pruebas de componentes en `tests/components` corren con `happy-dom`.
 */
export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    environmentMatchGlobs: [['tests/components/**/*.test.ts', 'happy-dom']],
    include: [
      'tests/unit/**/*.test.ts',
      'tests/viewmodel/**/*.test.ts',
      'tests/components/**/*.test.ts',
    ],
  },
});
