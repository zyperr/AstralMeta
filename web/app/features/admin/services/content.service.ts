import "server-only";
import { privateFetch } from "../../../core/services/private-api.service";
import { ServiceUnavailableError } from "../../../core/utils/service-unavailable";
import type { PublishTarget } from "../interfaces/publish.interface";
import { canonicalFromApi, contentVersion } from "../utils/content-version";
import { parseMainStatOptions, type MainStatSlotOptions } from "../utils/main-stat-options";
import { TIER_MODES } from "../utils/tier-modes";

const UNREADABLE = "No se pudo leer el contenido de la API.";

export type ContentRead =
  | { status: "found"; raw: unknown; version: string }
  | { status: "missing"; body: unknown };

function contentPath(target: PublishTarget): string {
  if (target.kind !== "tiers") return `characters/${target.characterId}`;
  const mode = TIER_MODES.find((item) => item.id === target.mode)!;
  return `tiers?${new URLSearchParams({ mode: mode.api })}`;
}

/** Contenido tal como está ahora (GET público, sin caché). En un 404 devuelve el cuerpo del error. */
export async function readContent(target: PublishTarget): Promise<ContentRead> {
  const res = await privateFetch(contentPath(target), { method: "GET" });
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
 * Lo que abre un editor: la respuesta sin filtrar (el modo de la tier list, o el personaje completo)
 * y su versión, para publicar después. Null si no existe.
 */
export async function loadEditableContent(
  target: PublishTarget,
): Promise<{ raw: unknown; version: string } | null> {
  const content = await readContent(target);
  return content.status === "found" ? { raw: content.raw, version: content.version } : null;
}

export async function getMainStatOptions(): Promise<MainStatSlotOptions[]> {
  const res = await privateFetch("builds/main-stat-options", { method: "GET" });
  const body: unknown = res?.ok ? await res.json().catch(() => undefined) : undefined;
  const options = parseMainStatOptions(body);
  if (!options) throw new ServiceUnavailableError(UNREADABLE);
  return options;
}
