import "server-only";
import { privateFetch } from "../../../core/services/private-api.service";
import { getSessionToken } from "../../../core/services/session.service";
import { ServiceUnavailableError } from "../../../core/utils/service-unavailable";
import type { BuildCatalog } from "../interfaces/build-draft.interface";
import type { PublishTarget } from "../interfaces/publish.interface";
import { parseLightCones, parseRelicSets } from "../utils/build-draft";
import { canonicalFromApi, contentVersion } from "../utils/content-version";
import { parseMainStatOptions, type MainStatSlotOptions } from "../utils/main-stat-options";
import { TIER_MODES } from "../utils/tier-modes";

const UNREADABLE = "No se pudo leer el contenido de la API.";

export type ContentRead =
  | { status: "found"; raw: unknown; version: string }
  | { status: "missing"; body: unknown };

function contentPath(target: PublishTarget): string {
  if (target.kind === "builds") return `admin/characters/${target.characterId}/builds`;
  if (target.kind === "summary") return `characters/${target.characterId}`;
  const mode = TIER_MODES.find((item) => item.id === target.mode)!;
  return `tiers?${new URLSearchParams({ mode: mode.api })}`;
}

/**
 * Contenido tal como está ahora, sin caché. En un 404 devuelve el cuerpo del error. Las builds se
 * leen con la sesión, porque su ruta avisa qué datos guardados omitió (R21); el resto es público.
 */
export async function readContent(target: PublishTarget): Promise<ContentRead> {
  const token = target.kind === "builds" ? await getSessionToken() : null;
  const res = await privateFetch(contentPath(target), { method: "GET", ...(token && { token }) });
  if (!res || (!res.ok && res.status !== 404)) throw new ServiceUnavailableError(UNREADABLE);

  const body: unknown = await res.json().catch(() => undefined);
  if (res.status === 404) return { status: "missing", body };

  // La tier list llega como una lista con el único modo pedido.
  const raw: unknown = target.kind === "tiers" ? (Array.isArray(body) ? body[0] : undefined) : body;
  const canonical = canonicalFromApi(target, raw);
  if (canonical === null) throw new ServiceUnavailableError(UNREADABLE);
  return { status: "found", raw, version: contentVersion(canonical) };
}

/**
 * Lo que abre un editor: la respuesta sin filtrar (el modo de la tier list, las builds del panel o
 * el personaje completo) y su versión, para publicar después. Null si no existe.
 */
export async function loadEditableContent(
  target: PublishTarget,
): Promise<{ raw: unknown; version: string } | null> {
  const content = await readContent(target);
  return content.status === "found" ? { raw: content.raw, version: content.version } : null;
}

async function readCatalog<T>(path: string, parse: (body: unknown) => T | null): Promise<T> {
  const res = await privateFetch(path, { method: "GET" });
  const body: unknown = res?.ok ? await res.json().catch(() => undefined) : undefined;
  const items = parse(body);
  if (!items) throw new ServiceUnavailableError(UNREADABLE);
  return items;
}

/** Conos, sets y ornamentos que se pueden recomendar. 500 es el máximo por página de la API. */
export async function getBuildCatalog(): Promise<BuildCatalog> {
  const [light_cone, sets] = await Promise.all([
    readCatalog("light-cones?limit=500", parseLightCones),
    readCatalog("relics/sets?limit=500", parseRelicSets),
  ]);
  return { light_cone, ...sets };
}

export function getMainStatOptions(): Promise<MainStatSlotOptions[]> {
  return readCatalog("builds/main-stat-options", parseMainStatOptions);
}
