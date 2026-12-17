import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { isCacheTag } from "../../core/utils/cache-tags";

function secretMatches(received: string | null, expected: string): boolean {
  if (received === null) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Invalida tags de la caché de datos de Next. Lo llama el backend al terminar
 * `POST /<recurso>/sync`, con el header `x-revalidate-secret` y el cuerpo `{ tags: string[] }`.
 * Se usa `{ expire: 0 }` porque es un webhook: los datos viejos deben desaparecer ya
 * (sin stale-while-revalidate) y `updateTag` solo existe dentro de Server Actions.
 */
export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || !secretMatches(request.headers.get("x-revalidate-secret"), secret)) {
    return Response.json({ message: "No autorizado" }, { status: 401 });
  }

  const invalidBody = () =>
    Response.json(
      { message: "El cuerpo debe ser { tags: string[] } con al menos un tag" },
      { status: 400 },
    );

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return invalidBody();
  }

  const tags = (body as { tags?: unknown } | null)?.tags;
  if (
    !Array.isArray(tags) ||
    tags.length === 0 ||
    !tags.every((tag): tag is string => typeof tag === "string")
  ) {
    return invalidBody();
  }

  const unknownTags = tags.filter((tag) => !isCacheTag(tag));
  if (unknownTags.length > 0) {
    return Response.json(
      { message: `Tags desconocidos: ${[...new Set(unknownTags)].join(", ")}` },
      { status: 400 },
    );
  }

  const revalidated = [...new Set(tags)];
  for (const tag of revalidated) {
    revalidateTag(tag, { expire: 0 });
  }

  return Response.json({ revalidated });
}
