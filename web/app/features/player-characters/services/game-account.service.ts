import "server-only";
import { cache } from "react";
import { privateFetch, type PrivateRequest } from "../../../core/services/private-api.service";
import { apiGetOrNull } from "../../../core/utils/api";
import { CACHE_TAGS } from "../../../core/utils/cache-tags";
import type {
  CharacterCatalog,
  GameAccountState,
  PlayerCharacter,
} from "../interfaces/player-character.interface";
import { toCharacterCatalog } from "../utils/catalog.adapter";
import { toGameAccountState } from "../utils/game-account.adapter";
import { hasUnreadableCharacter, toPlayerCharacters } from "../utils/player-character.adapter";

/** Respuesta de la API ya leída: estado (null sin respuesta), cuerpo y espera. */
export interface ApiResult {
  status: number | null;
  body: unknown;
  retryAfter: string | null;
}

async function call(path: string, request: PrivateRequest): Promise<ApiResult> {
  const res = await privateFetch(path, request);
  if (!res) return { status: null, body: undefined, retryAfter: null };
  return {
    status: res.status,
    body: (await res.json().catch(() => undefined)) as unknown,
    retryAfter: res.headers.get("retry-after"),
  };
}

// Todas con la sesión (US-16, T4 y T5). Cada una es un pedido a la API: nunca llegan a Enka desde el navegador.

export const requestGameAccount = (token: string) => call("game-account", { method: "GET", token });

export const requestLinkUid = (token: string, uid: string) =>
  call("game-account/link", { method: "POST", token, body: { uid } });

export const requestVerifyLink = (token: string) => call("game-account/verify", { method: "POST", token });

export const requestSync = (token: string) => call("game-account/sync", { method: "POST", token });

export const requestUnlink = (token: string) => call("game-account", { method: "DELETE", token });

export const requestPlayerCharacters = (token: string) => call("player-characters", { method: "GET", token });

export const requestRemoveCharacter = (token: string, characterId: number) =>
  call(`player-characters/${characterId}`, { method: "DELETE", token });

/** Lo que una página necesita para decidir qué mostrar: los datos, "sin sesión" o "no se pudo leer". */
export type Load<T> = { status: "ok"; data: T } | { status: "unauthorized" } | { status: "unavailable" };

function classify<T>(res: ApiResult, adapt: (body: unknown) => T | null): Load<T> {
  if (res.status === 401) return { status: "unauthorized" };
  const data = res.status === 200 ? adapt(res.body) : null;
  return data === null ? { status: "unavailable" } : { status: "ok", data };
}

export async function loadGameAccount(token: string): Promise<Load<GameAccountState>> {
  return classify(await requestGameAccount(token), toGameAccountState);
}

export async function loadPlayerCharacters(token: string): Promise<Load<PlayerCharacter[]>> {
  return classify(await requestPlayerCharacters(token), toPlayerCharacters);
}

/** Para el editor: si el personaje está guardado pero no se puede leer, falla en vez de abrirlo como nuevo. */
export async function loadCharactersForEditor(token: string, characterId: number): Promise<Load<PlayerCharacter[]>> {
  return classify(await requestPlayerCharacters(token), (body) =>
    hasUnreadableCharacter(body, characterId) ? null : toPlayerCharacters(body),
  );
}

/**
 * Árbol de trazas y textos de Eidolones del personaje, del catálogo público. null si el catálogo no lo
 * tiene o no se pudo leer: el detalle sigue mostrando lo guardado sin inventar lo que falta.
 */
export const getCharacterCatalog = cache(
  async (characterId: number, enhanced: boolean): Promise<CharacterCatalog | null> => {
    try {
      const body = await apiGetOrNull<unknown>(
        `characters/${characterId}`,
        CACHE_TAGS.characters,
        `Error al pedir el personaje ${characterId}`,
      );
      return toCharacterCatalog(body, characterId, enhanced ? characterId : null);
    } catch {
      console.error(`No se pudo leer el catálogo del personaje ${characterId}.`);
      return null;
    }
  },
);

/** PUT /player-characters/:id: agrega o edita a mano; reemplaza el personaje entero. */
export const requestSaveCharacter = (token: string, characterId: number, body: unknown) =>
  call(`player-characters/${characterId}`, { method: "PUT", token, body });
