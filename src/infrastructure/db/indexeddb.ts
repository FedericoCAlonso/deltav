/**
 * Nombre de la base de datos IndexedDB de la Calculadora eléctrica IEBA.
 */
export const NOMBRE_BD_IEBA = 'calculadora-electrica-ieba-db';

/**
 * Versión actual del esquema IndexedDB.
 * - v1: almacenes base (`ajustes`, `instrumentos`, `puentes`, `tablas`, `sesiones`).
 * - v2: agrega índice `por_fecha` en `sesiones`.
 * - v3: agrega almacén `informe` para el cuaderno de obra multi-escenario.
 */
export const VERSION_ESQUEMA_BD = 3;

/**
 * Nombres tipados de los object stores de IndexedDB.
 */
export type NombreAlmacen =
  'ajustes' | 'instrumentos' | 'puentes' | 'tablas' | 'sesiones' | 'informe';

/**
 * Aplica las migraciones incrementales del esquema al abrir o actualizar IndexedDB.
 * @param db Instancia de IDBDatabase dentro de `onupgradeneeded`.
 * @param transaccion Transacción de actualización activa.
 * @param versionAnterior Versión previa existente (0 si es base nueva).
 */
export function aplicarMigracionesEsquema(
  db: IDBDatabase,
  transaccion: IDBTransaction,
  versionAnterior: number,
): void {
  if (versionAnterior < 1) {
    if (!db.objectStoreNames.contains('ajustes')) {
      db.createObjectStore('ajustes', { keyPath: 'id' });
    }
    if (!db.objectStoreNames.contains('instrumentos')) {
      db.createObjectStore('instrumentos', { keyPath: 'id' });
    }
    if (!db.objectStoreNames.contains('puentes')) {
      db.createObjectStore('puentes', { keyPath: 'id' });
    }
    if (!db.objectStoreNames.contains('tablas')) {
      db.createObjectStore('tablas', { keyPath: 'id' });
    }
    if (!db.objectStoreNames.contains('sesiones')) {
      db.createObjectStore('sesiones', { keyPath: 'id' });
    }
  }

  if (versionAnterior < 2) {
    const almacenSesiones = transaccion.objectStore('sesiones');
    if (!almacenSesiones.indexNames.contains('por_fecha')) {
      almacenSesiones.createIndex('por_fecha', 'fechaModificacionIso', { unique: false });
    }
  }

  if (versionAnterior < 3) {
    if (!db.objectStoreNames.contains('informe')) {
      db.createObjectStore('informe', { keyPath: 'id' });
    }
  }
}

/**
 * Abre la base de datos IndexedDB aplicando automáticamente las migraciones pendientes.
 * @param nombreBd Nombre opcional (útil para aislar pruebas automatizadas).
 * @param versionObjetivo Versión objetivo del esquema (por defecto la versión actual).
 * @returns Promesa resuelta con la conexión abierta a IndexedDB.
 */
export function abrirBaseDatosIeba(
  nombreBd = NOMBRE_BD_IEBA,
  versionObjetivo = VERSION_ESQUEMA_BD,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const solicitud = indexedDB.open(nombreBd, versionObjetivo);

    solicitud.onupgradeneeded = (evento) => {
      const db = solicitud.result;
      const transaccion = solicitud.transaction;
      if (!transaccion) return;
      aplicarMigracionesEsquema(db, transaccion, evento.oldVersion);
    };

    solicitud.onsuccess = () => resolve(solicitud.result);
    solicitud.onerror = () =>
      reject(solicitud.error ?? new Error('No se pudo abrir la base de datos IndexedDB.'));
  });
}

/**
 * Envuelve una solicitud IDBRequest en una Promesa tipada.
 * @param solicitud Solicitud nativa de IndexedDB.
 * @returns Promesa con el resultado tipado.
 */
function promesaSolicitud<T>(solicitud: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    solicitud.onsuccess = () => resolve(solicitud.result);
    solicitud.onerror = () =>
      reject(solicitud.error ?? new Error('Error en operación de IndexedDB.'));
  });
}

/**
 * Espera a que finalice completamente una transacción de IndexedDB.
 * @param transaccion Transacción activa.
 * @returns Promesa resuelta al confirmarse la transacción.
 */
function esperarTransaccion(transaccion: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaccion.oncomplete = () => resolve();
    transaccion.onerror = () =>
      reject(transaccion.error ?? new Error('Error al confirmar la transacción en IndexedDB.'));
    transaccion.onabort = () =>
      reject(transaccion.error ?? new Error('Transacción de IndexedDB abortada.'));
  });
}

/**
 * Obtiene todos los registros almacenados en un object store.
 * @param db Conexión abierta a IndexedDB.
 * @param almacen Nombre del almacén.
 * @returns Lista de registros tipados.
 */
export async function obtenerTodosLosRegistros<T>(
  db: IDBDatabase,
  almacen: NombreAlmacen,
): Promise<readonly T[]> {
  const tx = db.transaction(almacen, 'readonly');
  const store = tx.objectStore(almacen);
  const resultados = await promesaSolicitud(store.getAll() as IDBRequest<T[]>);
  await esperarTransaccion(tx);
  return resultados;
}

/**
 * Obtiene un registro individual por clave primaria, o `null` si no existe.
 * @param db Conexión abierta a IndexedDB.
 * @param almacen Nombre del almacén.
 * @param clave Clave primaria del registro.
 * @returns Registro encontrado o `null`.
 */
export async function obtenerRegistroPorClave<T>(
  db: IDBDatabase,
  almacen: NombreAlmacen,
  clave: string,
): Promise<T | null> {
  const tx = db.transaction(almacen, 'readonly');
  const store = tx.objectStore(almacen);
  const resultado = await promesaSolicitud(store.get(clave) as IDBRequest<T | undefined>);
  await esperarTransaccion(tx);
  return resultado ?? null;
}

/**
 * Inserta o actualiza un registro dentro de un object store.
 * @param db Conexión abierta a IndexedDB.
 * @param almacen Nombre del almacén.
 * @param registro Objeto a persistir (debe contener su propiedad `id`).
 */
export async function guardarRegistro<T extends { readonly id: string }>(
  db: IDBDatabase,
  almacen: NombreAlmacen,
  registro: T,
): Promise<void> {
  const tx = db.transaction(almacen, 'readwrite');
  const store = tx.objectStore(almacen);
  store.put(registro);
  await esperarTransaccion(tx);
}

/**
 * Elimina un registro por clave primaria en un object store.
 * @param db Conexión abierta a IndexedDB.
 * @param almacen Nombre del almacén.
 * @param clave Clave primaria a eliminar.
 */
export async function eliminarRegistroPorClave(
  db: IDBDatabase,
  almacen: NombreAlmacen,
  clave: string,
): Promise<void> {
  const tx = db.transaction(almacen, 'readwrite');
  const store = tx.objectStore(almacen);
  store.delete(clave);
  await esperarTransaccion(tx);
}

/**
 * Reemplaza atómicamente el contenido completo de varios almacenes (usado al restaurar respaldo JSON).
 * @param db Conexión abierta a IndexedDB.
 * @param datosPorAlmacen Mapa de registros a escribir por cada almacén.
 */
export async function reemplazarTodoEnTransaccion(
  db: IDBDatabase,
  datosPorAlmacen: Readonly<Record<NombreAlmacen, readonly { readonly id: string }[]>>,
): Promise<void> {
  const almacenes: readonly NombreAlmacen[] = [
    'ajustes',
    'instrumentos',
    'puentes',
    'tablas',
    'sesiones',
    'informe',
  ];
  const tx = db.transaction([...almacenes], 'readwrite');
  for (const nombre of almacenes) {
    const store = tx.objectStore(nombre);
    store.clear();
    for (const registro of datosPorAlmacen[nombre]) {
      store.put(registro);
    }
  }
  await esperarTransaccion(tx);
}
