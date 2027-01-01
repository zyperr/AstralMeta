"use server";

import { getSessionToken } from "../../../core/services/session.service";
import type { ActionOutcome, PlayerCharacter } from "../interfaces/player-character.interface";
import { requestSaveCharacter } from "../services/game-account.service";
import { toPlayerCharacter } from "../utils/player-character.adapter";
import { parsePutBody, saveFailure } from "../utils/save.errors";

// A diferencia de las otras acciones, esta no redirige nunca: un 401 o una sesión vencida perderían el
// borrador. Devuelve el error y el editor lo muestra con lo cargado intacto. No registra nada del cuerpo.

const INVALID = {
  ok: false,
  error: "AstralMeta no aceptó los datos. No perdiste nada: revisá lo que cargaste y probá de nuevo.",
  codigo: "cuerpo_invalido",
} as const;

const MAX_ID = 2_147_483_647;
const SAVED_UNREADABLE = "Se guardó el personaje, pero no pudimos leer la respuesta. Abrí Mis personajes para comprobarlo.";

/** R27, R28, R31: guarda el personaje a mano. El servidor valida y decide; acá solo la forma. */
export async function saveCharacterAction(characterId: number, body: unknown): Promise<ActionOutcome<PlayerCharacter>> {
  const token = await getSessionToken();
  if (!token) return { ok: false, ...saveFailure({ status: 401, body: undefined, retryAfter: null }) };

  const parsed = parsePutBody(body);
  if (typeof characterId !== "number" || !Number.isInteger(characterId) || characterId < 1 || characterId > MAX_ID || !parsed) {
    return INVALID;
  }

  const res = await requestSaveCharacter(token, characterId, parsed);
  if (res.status !== 200 && res.status !== 201) return { ok: false, ...saveFailure(res) };

  const saved = toPlayerCharacter((res.body as { personaje?: unknown } | undefined)?.personaje);
  // La operación ya se hizo: se avisa, para que no se vuelva a guardar creyendo que falló.
  return saved
    ? { ok: true, data: saved }
    : { ok: false, error: SAVED_UNREADABLE, codigo: "respuesta_ilegible" };
}
