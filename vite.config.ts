import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

/** Directorio raíz del proyecto resuelto desde el módulo ESM. */
const DIRECTORIO_RAIZ = dirname(fileURLToPath(import.meta.url));

/** Política CSP estricta inyectada únicamente en el build de producción (permite HMR limpio en dev). */
const CSP_PRODUCCION =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' blob:; manifest-src 'self'; worker-src 'self'; base-uri 'self'; form-action 'self'; object-src 'none';";

/**
 * Plugin de Vite que inyecta la política CSP estricta en `dist/index.html`
 * y compila un Service Worker con precache versionado a partir del build real.
 */
function pwaPrecachePlugin(): Plugin {
  return {
    name: 'ieba-pwa-precache',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta name="theme-color"',
        `<meta http-equiv="Content-Security-Policy" content="${CSP_PRODUCCION}" />\n    <meta name="theme-color"`,
      );
    },
    generateBundle(_options, bundle) {
      /** Lista de rutas relativas a precachear en el Service Worker. */
      const rutasPrecache = new Set<string>([
        './',
        './index.html',
        './manifest.webmanifest',
        './icons/favicon.svg',
        './icons/icon-192.png',
        './icons/icon-512.png',
        './icons/icon-maskable-512.png',
      ]);

      /** Acumulador de contenido para calcular un hash determinista de versión. */
      const hash = createHash('sha256');

      for (const [nombreArchivo, salida] of Object.entries(bundle)) {
        if (nombreArchivo === 'sw.js') continue;
        rutasPrecache.add(`./${nombreArchivo}`);
        if (salida.type === 'chunk') {
          hash.update(salida.code);
        } else {
          hash.update(
            typeof salida.source === 'string' ? salida.source : Buffer.from(salida.source),
          );
        }
      }

      /** Identificador corto de versión de caché basado en el contenido del build. */
      const versionCache = `ieba-v1-${hash.digest('hex').slice(0, 12)}`;
      /** Plantilla del Service Worker tomada desde src/sw.js.tmpl. */
      const rutaPlantilla = resolve(DIRECTORIO_RAIZ, 'src/sw.template.js');
      const plantilla = readFileSync(rutaPlantilla, 'utf-8');
      /** Código final del Service Worker con versión y lista de activos inyectadas. */
      const codigoSw = plantilla
        .replace('__CACHE_VERSION__', JSON.stringify(versionCache))
        .replace('__PRECACHE_URLS__', JSON.stringify(Array.from(rutasPrecache).sort()));

      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: codigoSw,
      });
    },
  };
}

/** Configuración principal de Vite para la PWA Calculadora eléctrica IEBA. */
export default defineConfig({
  base: './',
  plugins: [pwaPrecachePlugin()],
  build: {
    target: 'es2022',
    sourcemap: false,
    minify: 'esbuild',
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
});
