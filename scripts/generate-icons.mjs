import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { deflateSync } from 'node:zlib';

/**
 * Calcula la tabla CRC32 estándar IEEE 802.3 para construir chunks PNG válidos.
 * @returns {Uint32Array} Tabla de 256 entradas precomputadas.
 */
function crearTablaCrc32() {
  const tabla = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let valor = i;
    for (let bit = 0; bit < 8; bit += 1) {
      valor = (valor & 1) !== 0 ? 0xedb88320 ^ (valor >>> 1) : valor >>> 1;
    }
    tabla[i] = valor >>> 0;
  }
  return tabla;
}

/** Tabla CRC32 compartida por el codificador PNG. */
const TABLA_CRC32 = crearTablaCrc32();

/**
 * Calcula el CRC32 de un búfer binario.
 * @param {Uint8Array} datos Secuencia de bytes a verificar.
 * @returns {number} Entero sin signo de 32 bits.
 */
function calcularCrc32(datos) {
  let crc = 0xffffffff;
  for (let i = 0; i < datos.length; i += 1) {
    crc = TABLA_CRC32[(crc ^ datos[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Empaqueta un chunk PNG (longitud, tipo, datos y CRC32).
 * @param {string} tipo Nombre ASCII de 4 caracteres del chunk.
 * @param {Uint8Array} datos Contenido del chunk.
 * @returns {Uint8Array} Chunk codificado.
 */
function crearChunkPng(tipo, datos) {
  const tipoBytes = Buffer.from(tipo, 'ascii');
  const salida = new Uint8Array(12 + datos.length);
  const vista = new DataView(salida.buffer);
  vista.setUint32(0, datos.length, false);
  salida.set(tipoBytes, 4);
  salida.set(datos, 8);
  const paraCrc = salida.subarray(4, 8 + datos.length);
  vista.setUint32(8 + datos.length, calcularCrc32(paraCrc), false);
  return salida;
}

/**
 * Codifica una imagen RGBA en formato PNG válido sin dependencias externas.
 * @param {number} ancho Ancho en píxeles.
 * @param {number} alto Alto en píxeles.
 * @param {Uint8Array} rgba Píxeles en orden RGBA.
 * @returns {Buffer} Archivo PNG completo.
 */
function codificarPng(ancho, alto, rgba) {
  const firma = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = new Uint8Array(13);
  const vistaIhdr = new DataView(ihdr.buffer);
  vistaIhdr.setUint32(0, ancho, false);
  vistaIhdr.setUint32(4, alto, false);
  ihdr[8] = 8; // profundidad 8 bits
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const bytesPorFila = ancho * 4 + 1;
  const crudo = new Uint8Array(bytesPorFila * alto);
  for (let y = 0; y < alto; y += 1) {
    const offsetFila = y * bytesPorFila;
    crudo[offsetFila] = 0; // filtro None
    crudo.set(rgba.subarray(y * ancho * 4, (y + 1) * ancho * 4), offsetFila + 1);
  }

  const comprimido = deflateSync(crudo, { level: 9 });
  return Buffer.concat([
    firma,
    crearChunkPng('IHDR', ihdr),
    crearChunkPng('IDAT', comprimido),
    crearChunkPng('IEND', new Uint8Array(0)),
  ]);
}

/**
 * Renderiza el ícono vectorial rasterizado de Calculadora Eléctrica IEBA:
 * fondo azul técnico M3 con símbolo estilizado de lazo/omega y rayo dorado.
 * @param {number} tamano Lado del ícono cuadrado en píxeles.
 * @param {boolean} esMaskable Si es true, aplica margen seguro del 20 % para recorte adaptativo.
 * @returns {Uint8Array} Búfer RGBA.
 */
function dibujarIcono(tamano, esMaskable) {
  const rgba = new Uint8Array(tamano * tamano * 4);
  const escala = esMaskable ? 0.68 : 0.86;
  const cx = tamano / 2;
  const cy = tamano / 2;
  const radioExt = (tamano / 2) * escala;

  for (let y = 0; y < tamano; y += 1) {
    for (let x = 0; x < tamano; x += 1) {
      const idx = (y * tamano + x) * 4;
      // Fondo base azul técnico (#0B3C5D) con suave gradiente vertical
      const t = y / tamano;
      let r = Math.round(11 + t * 8);
      let g = Math.round(60 + t * 18);
      let b = Math.round(93 + t * 24);
      let a = 255;

      // Esquinas redondeadas cuando no es maskable
      if (!esMaskable) {
        const margen = tamano * 0.18;
        const dxBorde = Math.max(0, Math.abs(x - cx) - (tamano / 2 - margen));
        const dyBorde = Math.max(0, Math.abs(y - cy) - (tamano / 2 - margen));
        if (Math.hypot(dxBorde, dyBorde) > margen) {
          a = 0;
        }
      }

      // Coordenadas normalizadas [-1, 1] dentro del área útil
      const nx = (x - cx) / radioExt;
      const ny = (y - cy) / radioExt;
      const dist = Math.hypot(nx, ny);

      // Aro principal (símbolo de lazo eléctrico / Omega abierto abajo)
      const enAro = dist >= 0.56 && dist <= 0.78 && !(ny > 0.35 && Math.abs(nx) < 0.32);
      // Patas inferiores del símbolo Omega
      const enPataIzq = ny >= 0.52 && ny <= 0.72 && nx >= -0.78 && nx <= -0.26;
      const enPataDer = ny >= 0.52 && ny <= 0.72 && nx >= 0.26 && nx <= 0.78;
      // Rayo central estilizado (dos triángulos inclinados)
      const enRayoSup =
        ny >= -0.45 &&
        ny <= 0.04 &&
        nx >= -0.05 - (0.04 - ny) * 0.45 &&
        nx <= 0.24 - (0.04 - ny) * 0.15;
      const enRayoInf =
        ny >= -0.04 &&
        ny <= 0.45 &&
        nx >= -0.24 + (ny + 0.04) * 0.15 &&
        nx <= 0.05 + (ny + 0.04) * 0.45;

      if (enAro || enPataIzq || enPataDer) {
        r = 232;
        g = 244;
        b = 252;
      }
      if (enRayoSup || enRayoInf) {
        r = 255;
        g = 196;
        b = 0;
      }

      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = a;
    }
  }

  return rgba;
}

/** Contenido SVG del favicon local sin peticiones externas. */
const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Calculadora eléctrica IEBA">
  <rect width="64" height="64" rx="14" fill="#0B3C5D"/>
  <path d="M18 46H25V41A15 15 0 1 1 39 41V46H46V52H34V40A9 9 0 1 0 30 40V52H18Z" fill="#E8F4FC"/>
  <path d="M35 16L24 33H32L29 48L40 31H32Z" fill="#FFC400"/>
</svg>
`;

/** Carpeta destino de íconos públicos. */
const carpetaIconos = resolve(process.cwd(), 'public/icons');
mkdirSync(carpetaIconos, { recursive: true });

writeFileSync(resolve(carpetaIconos, 'favicon.svg'), FAVICON_SVG, 'utf-8');
writeFileSync(
  resolve(carpetaIconos, 'icon-192.png'),
  codificarPng(192, 192, dibujarIcono(192, false)),
);
writeFileSync(
  resolve(carpetaIconos, 'icon-512.png'),
  codificarPng(512, 512, dibujarIcono(512, false)),
);
writeFileSync(
  resolve(carpetaIconos, 'icon-maskable-512.png'),
  codificarPng(512, 512, dibujarIcono(512, true)),
);

process.stdout.write('Íconos PWA generados correctamente en public/icons/.\n');
