import "server-only";
import { revalidateTag, updateTag } from "next/cache";
import { privateFetch } from "../../../core/services/private-api.service";
import { getAccess, getSessionToken } from "../../../core/services/session.service";
import { CACHE_TAGS } from "../../../core/utils/cache-tags";
import { ServiceUnavailableError } from "../../../core/utils/service-unavailable";
import type { PublishResult, PublishTarget } from "../interfaces/publish.interface";
import { apiErrorMessages } from "../utils/api-messages";
import { omittedData } from "../utils/build-draft";
import { canonicalFromApi, canonicalFromBody, contentVersion } from "../utils/content-version";
import { parsePublishRequest } from "../utils/publish-request";
import { TIER_MODES } from "../utils/tier-modes";
import { readContent, type ContentRead } from "./content.service";

function putPath(target: PublishTarget): string {
  if (target.kind !== "tiers") return `characters/${target.characterId}/${target.kind}`;
  return `tiers/${TIER_MODES.find((item) => item.id === target.mode)!.api}`;
}

/**
 * Publica un contenido si sigue como estaba al abrir el editor. No redirige ni lanza ante un fallo
 * esperado: el editor conserva lo escrito y muestra el resultado.
 */
export async function publishContent(input: unknown): Promise<PublishResult> {
  // La sesión va primero: quien no es admin no provoca ni siquiera una lectura.
  const access = await getAccess();
  if (access.status === "anonymous") return { status: "expired" };
  if (access.status === "denied") return { status: "forbidden" };
  if (access.status === "unavailable") return { status: "unavailable" };
  const token = await getSessionToken();
  if (!token) return { status: "expired" };

  const parsed = parsePublishRequest(input);
  if (!parsed.ok) return { status: "invalid", messages: parsed.messages };
  const { request } = parsed;
  const { target } = request;

  let current: ContentRead;
  try {
    current = await readContent(target);
  } catch (error) {
    if (error instanceof ServiceUnavailableError) return { status: "unavailable" };
    throw error;
  }
  if (current.status === "missing") {
    return { status: "invalid", messages: apiErrorMessages(current.body) };
  }

  // La versión no incluye lo que la API omitió: se comprueba aparte, antes de dar nada por guardado.
  const omitted = target.kind === "builds" ? omittedData(current.raw) : [];
  if (omitted.length > 0) return { status: "invalid", messages: omitted };

  const tag = target.kind === "tiers" ? CACHE_TAGS.tiers : CACHE_TAGS.characters;
  const desired = contentVersion(canonicalFromBody(request));
  // Ya está guardado (por ejemplo, al reintentar tras un resultado incierto).
  if (current.version === desired) {
    updateTag(tag);
    return { status: "published", version: desired };
  }
  const known = [request.version, ...(request.sentVersions ?? [])];
  if (!known.includes(current.version)) return { status: "conflict" };

  const res = await privateFetch(putPath(target), { method: "PUT", token, body: request.body });
  if (res?.ok) {
    updateTag(tag);
    const saved = canonicalFromApi(target, await res.json().catch(() => undefined));
    return { status: "published", version: saved === null ? desired : contentVersion(saved) };
  }
  if (res?.status === 401) return { status: "expired" };
  if (res?.status === 403) return { status: "forbidden" };
  if (res && res.status >= 400 && res.status < 500) {
    const body: unknown = await res.json().catch(() => undefined);
    return { status: "invalid", messages: apiErrorMessages(body) };
  }
  // Puede haberse guardado igualmente. Con perfil, revalidateTag no vuelve a renderizar el panel:
  // si la API sigue caída, el error reemplazaría al editor y se perdería el borrador.
  revalidateTag(tag, "max");
  return { status: "uncertain", version: desired };
}
