import { readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

/**
 * Presupuesto máximo de tamaño en bytes comprimidos (gzip) para todo el código
 * JS + CSS de la carga inicial de la PWA (120 KB).
 */
const PRESUPUESTO_GZIP_BYTES = 120 * 1024;

/**
 * Recorre recursivamente un directorio devolviendo todas las rutas de archivo.
 * @param {string} directorio Ruta raíz a explorar.
 * @returns {string[]} Lista de rutas absolutas.
 */
function listarArchivos(directorio) {
  const resultado = [];
  for (const entrada of readdirSync(directorio)) {
    const ruta = join(directorio, entrada);
    const info = statSync(ruta);
    if (info.isDirectory()) {
      resultado.push(...listarArchivos(ruta));
    } else {
      resultado.push(ruta);
    }
  }
  return resultado;
}

const carpetaDist = resolve(process.cwd(), 'dist');
const archivos = listarArchivos(carpetaDist);

let totalCrudo = 0;
let totalGzip = 0;

for (const archivo of archivos) {
  const ext = extname(archivo);
  if (ext !== '.js' && ext !== '.css') continue;
  const contenido = readFileSync(archivo);
  const gzip = gzipSync(contenido, { level: 9 });
  totalCrudo += contenido.length;
  totalGzip += gzip.length;
  const relativo = archivo.replace(`${carpetaDist}/`, '');
  process.stdout.write(
    `  ${relativo}: ${(contenido.length / 1024).toFixed(2)} KB crudo / ${(gzip.length / 1024).toFixed(2)} KB gzip\n`,
  );
}

process.stdout.write(
  `Total JS+CSS: ${(totalCrudo / 1024).toFixed(2)} KB crudo / ${(totalGzip / 1024).toFixed(2)} KB gzip (límite: ${(PRESUPUESTO_GZIP_BYTES / 1024).toFixed(0)} KB gzip)\n`,
);

if (totalGzip > PRESUPUESTO_GZIP_BYTES) {
  process.stderr.write(
    `ERROR: Se superó el presupuesto de tamaño gzip (${totalGzip} > ${PRESUPUESTO_GZIP_BYTES} bytes).\n`,
  );
  process.exit(1);
}
