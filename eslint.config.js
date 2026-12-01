import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import prettierConfig from 'eslint-config-prettier';
import globals from 'globals';

/**
 * Configuración de ESLint en formato flat para garantizar TypeScript estricto
 * (sin uso de `any`) y fronteras arquitectónicas MVVM entre Model, ViewModel y View.
 */
export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['**/*.ts'],
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.es2022,
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/explicit-function-return-type': [
        'error',
        { allowExpressions: true, allowTypedFunctionExpressions: true },
      ],
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
  },
  {
    /** Regla MVVM: la capa Model no puede depender de infraestructura, ViewModel ni View. */
    files: ['src/model/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['lit', 'lit/*'], message: 'Model no puede importar Lit ni vistas.' },
            {
              group: ['**/view/**', '**/viewmodel/**', '**/infrastructure/**'],
              message: 'Model debe permanecer puro y sin dependencias de capas externas.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        'window',
        'document',
        'localStorage',
        'indexedDB',
        'navigator',
      ],
    },
  },
  {
    /** Regla MVVM: la capa ViewModel no puede depender de View, Lit ni del DOM. */
    files: ['src/viewmodel/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['lit', 'lit/*'],
              message: 'ViewModel no puede depender de Lit ni de la vista.',
            },
            { group: ['**/view/**'], message: 'ViewModel no puede conocer la capa View.' },
          ],
        },
      ],
      'no-restricted-globals': ['error', 'window', 'document', 'HTMLElement', 'customElements'],
    },
  },
  {
    files: ['src/sw.template.js'],
    languageOptions: {
      globals: {
        ...globals.serviceworker,
        __CACHE_VERSION__: 'readonly',
        __PRECACHE_URLS__: 'readonly',
      },
    },
  },
  {
    files: ['scripts/**/*.mjs', 'eslint.config.js'],
    languageOptions: {
      globals: {
        ...globals.node,
        ...globals.es2022,
      },
    },
  },
  prettierConfig,
);
