import { v2 as cloudinary } from 'cloudinary';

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

  async upload(data: Buffer, publicId: string): Promise<void> {
    try {
      await cloudinary.uploader.upload(
        `data:image/png;base64,${data.toString('base64')}`,
        {
          public_id: publicId,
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
