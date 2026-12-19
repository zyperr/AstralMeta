import { v2 as cloudinary } from 'cloudinary';
import { manualEnemyId } from './enemy-sprites.js';

/** Error del almacén de imágenes. El mensaje nunca incluye credenciales ni datos del SDK. */
export class EnemyImageStoreError extends Error {
  constructor(
    message: string,
    readonly httpCode?: number,
  ) {
    super(message);
    this.name = 'EnemyImageStoreError';
  }
}

export interface EnemyImageStore {
  /** public_id de todo lo subido bajo el prefijo. */
  listPublicIds(prefix: string): Promise<Set<string>>;
  upload(data: Buffer, publicId: string): Promise<void>;
  /** Imágenes subidas a mano a una carpeta: id de enemigo -> public_id del asset. */
  listManual(folder: string): Promise<Map<number, string>>;
  /** Todos los assets de una carpeta: public_id y nombre (display_name o último segmento del public_id). */
  listFolder(folder: string): Promise<{ publicId: string; name: string }[]>;
  /** URL pública de entrega (determinista, sin llamar a la API). */
  deliveryUrl(publicId: string): string;
}

const LIST_PAGE_SIZE = 500;
/** El original guardado se achica (el plan gratuito tiene poco espacio). */
const STORED_MAX_SIZE = 512;
const DELIVERY_WIDTH = 256;

/**
 * Extrae solo el código HTTP de un error del SDK (cuyo mensaje podría incluir datos de la cuenta).
 * El SDK rechaza con `{ request_options, query_params, error }` y el código en `error.http_code`;
 * por eso se lee también ahí.
 */
export function httpCodeOf(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const direct = (error as { http_code?: unknown }).http_code;
  if (typeof direct === 'number') return direct;
  const inner = (error as { error?: unknown }).error;
  if (typeof inner === 'object' && inner !== null) {
    const nested = (inner as { http_code?: unknown }).http_code;
    if (typeof nested === 'number') return nested;
  }
  return undefined;
}

/**
 * Carpeta (asset_folder) que le corresponde a un public_id: todo lo anterior al último `/`.
 * La cuenta usa dynamic folders, donde el public_id no crea carpeta en la Media Library.
 */
export function assetFolderOf(publicId: string): string | undefined {
  const index = publicId.lastIndexOf('/');
  return index > 0 ? publicId.slice(0, index) : undefined;
}

/** Arma el error con un texto propio: nunca se usa el mensaje del SDK. */
function toStoreError(action: string, error: unknown): EnemyImageStoreError {
  const code = httpCodeOf(error);
  let detail = 'error de conexión';
  if (code !== undefined) {
    detail =
      code === 401 || code === 403
        ? `HTTP ${code}: credenciales inválidas, revisá CLOUDINARY_URL`
        : `HTTP ${code}`;
  }
  return new EnemyImageStoreError(`${action} (${detail})`, code);
}

class CloudinaryEnemyImageStore implements EnemyImageStore {
  async listPublicIds(prefix: string): Promise<Set<string>> {
    const ids = new Set<string>();
    let nextCursor: string | undefined;
    try {
      do {
        const page = (await cloudinary.api.resources({
          type: 'upload',
          resource_type: 'image',
          prefix,
          max_results: LIST_PAGE_SIZE,
          ...(nextCursor ? { next_cursor: nextCursor } : {}),
        })) as { resources?: { public_id?: string }[]; next_cursor?: string };
        for (const resource of page.resources ?? []) {
          if (typeof resource.public_id === 'string')
            ids.add(resource.public_id);
        }
        nextCursor = page.next_cursor;
      } while (nextCursor);
    } catch (error) {
      throw toStoreError('No se pudo listar las imágenes de Cloudinary', error);
    }
    return ids;
  }

  async listManual(folder: string): Promise<Map<number, string>> {
    const found = new Map<number, string>();
    let nextCursor: string | undefined;
    try {
      do {
        const page = (await cloudinary.api.resources_by_asset_folder(folder, {
          max_results: LIST_PAGE_SIZE,
          ...(nextCursor ? { next_cursor: nextCursor } : {}),
        })) as {
          resources?: { public_id?: string; display_name?: string }[];
          next_cursor?: string;
        };
        for (const resource of page.resources ?? []) {
          if (typeof resource.public_id !== 'string') continue;
          const lastSegment = resource.public_id.split('/').pop() ?? '';
          const id =
            typeof resource.display_name === 'string'
              ? (manualEnemyId(resource.display_name) ??
                manualEnemyId(lastSegment))
              : manualEnemyId(lastSegment);
          if (id !== null && !found.has(id)) found.set(id, resource.public_id);
        }
        nextCursor = page.next_cursor;
      } while (nextCursor);
    } catch (error) {
      throw toStoreError(
        'No se pudo listar las imágenes manuales de Cloudinary',
        error,
      );
    }
    return found;
  }

  async listFolder(
    folder: string,
  ): Promise<{ publicId: string; name: string }[]> {
    const found: { publicId: string; name: string }[] = [];
    let nextCursor: string | undefined;
    try {
      do {
        const page = (await cloudinary.api.resources_by_asset_folder(folder, {
          max_results: LIST_PAGE_SIZE,
          ...(nextCursor ? { next_cursor: nextCursor } : {}),
        })) as {
          resources?: { public_id?: string; display_name?: string }[];
          next_cursor?: string;
        };
        for (const resource of page.resources ?? []) {
          if (typeof resource.public_id !== 'string') continue;
          const name =
            typeof resource.display_name === 'string'
              ? resource.display_name
              : (resource.public_id.split('/').pop() ?? '');
          found.push({ publicId: resource.public_id, name });
        }
        nextCursor = page.next_cursor;
      } while (nextCursor);
    } catch (error) {
      throw toStoreError('No se pudo listar una carpeta de Cloudinary', error);
    }
    return found;
  }

  async upload(data: Buffer, publicId: string): Promise<void> {
    const assetFolder = assetFolderOf(publicId);
    try {
      await cloudinary.uploader.upload(
        `data:image/png;base64,${data.toString('base64')}`,
        {
          public_id: publicId,
          ...(assetFolder ? { asset_folder: assetFolder } : {}),
          overwrite: false,
          resource_type: 'image',
          transformation: [
            { width: STORED_MAX_SIZE, height: STORED_MAX_SIZE, crop: 'limit' },
          ],
        },
      );
    } catch (error) {
      throw toStoreError('No se pudo subir una imagen a Cloudinary', error);
    }
  }

  deliveryUrl(publicId: string): string {
    return cloudinary.url(publicId, {
      secure: true,
      urlAnalytics: false, // sin el parámetro ?_a=... para que la URL quede limpia
      transformation: [
        {
          fetch_format: 'auto',
          quality: 'auto',
          width: DELIVERY_WIDTH,
          crop: 'limit',
        },
      ],
    });
  }
}

/**
 * Crea el almacén con la configuración de `CLOUDINARY_URL`. Devuelve null si la variable está vacía.
 * Lanza `EnemyImageStoreError` (sin datos de la variable) si tiene un formato inválido.
 * Se llama al usarlo, no al importar: ConfigModule carga el .env después de importar los módulos.
 */
export function createCloudinaryStore(): EnemyImageStore | null {
  if (!process.env.CLOUDINARY_URL?.trim()) return null;
  try {
    cloudinary.config(true); // recarga la configuración desde el entorno
    cloudinary.config({ secure: true });
  } catch {
    throw new EnemyImageStoreError('CLOUDINARY_URL tiene un formato inválido');
  }
  if (!cloudinary.config().cloud_name) {
    throw new EnemyImageStoreError(
      'CLOUDINARY_URL no incluye el nombre de la cuenta',
    );
  }
  return new CloudinaryEnemyImageStore();
}
