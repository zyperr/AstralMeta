"use server";

import { redirect } from "next/navigation";
import { getSessionToken } from "../../../core/services/session.service";
import type {
  ActionOutcome,
  PendingLink,
  SyncOutcome,
  VerifyOutcome,
} from "../interfaces/player-character.interface";
import {
  type ApiResult,
  requestLinkUid,
  requestRemoveCharacter,
  requestSync,
  requestUnlink,
  requestVerifyLink,
} from "../services/game-account.service";
import { toLinkResult, toSyncResult, toVerifyResult } from "../utils/game-account.adapter";
import { type GameAction, gameFailure, UNREADABLE } from "../utils/game-account.errors";

// Toda acción exige la sesión: se puede invocar con un POST directo. Ninguna llama a refresh(): un
// refresh del servidor mientras el cliente navega corta el stream y muestra error.tsx (L34 de la
// US-24). El cliente actualiza la página solo si sigue en ella.

export type ActionOrigin = "cuenta" | "mis-personajes";

const LOGIN: Record<ActionOrigin, string> = {
  cuenta: "/ingresar?next=/cuenta",
  "mis-personajes": "/ingresar?next=/mis-personajes",
};

const UID_FORMAT = /^[1-9]\d{8}$/;
const originOf = (value: unknown): ActionOrigin => (value === "cuenta" ? "cuenta" : "mis-personajes");
const OK_NULL: ActionOutcome<null> = { ok: true, data: null };
const isOk = (res: ApiResult, ...statuses: number[]) => res.status !== null && statuses.includes(res.status);

async function sessionToken(origin: ActionOrigin): Promise<string> {
  const token = await getSessionToken();
  if (!token) redirect(LOGIN[origin]);
  return token;
}

/** Traduce un fallo; un 401 es la sesión vencida. */
function failure(origin: ActionOrigin, action: GameAction, res: ApiResult): ActionOutcome<never> {
  if (res.status === 401) redirect(LOGIN[origin]);
  return { ok: false, ...gameFailure(action, res) };
}

/** Un éxito cuyo cuerpo no se reconoce: la operación ya se hizo, así que se avisa y el cliente actualiza. */
const unreadable = (): ActionOutcome<never> => ({ ok: false, error: UNREADABLE, codigo: "respuesta_ilegible" });

/** R2-R4: pide el código para ese UID. El UID se valida acá también, no solo en el formulario. */
export async function linkUidAction(uid: string): Promise<ActionOutcome<PendingLink>> {
  const token = await sessionToken("cuenta");
  if (typeof uid !== "string" || !UID_FORMAT.test(uid)) {
    return { ok: false, error: "El UID tiene que tener 9 dígitos y no empezar con 0." };
  }
  const res = await requestLinkUid(token, uid);
  if (!isOk(res, 200, 201)) return failure("cuenta", "link", res);
  const pending = toLinkResult(res.body);
  return pending ? { ok: true, data: pending } : unreadable();
}

/** R5-R9: lee la firma del UID pendiente (la API no recibe uno del cliente) y trae los personajes. */
export async function verifyLinkAction(): Promise<ActionOutcome<VerifyOutcome>> {
  const token = await sessionToken("cuenta");
  const res = await requestVerifyLink(token);
  if (!isOk(res, 200, 201)) return failure("cuenta", "verify", res);
  const outcome = toVerifyResult(res.body);
  return outcome ? { ok: true, data: outcome } : unreadable();
}

/** R10-R16, R33: sincroniza. `origin` solo elige a dónde volver si la sesión venció. */
export async function syncCharactersAction(origin: ActionOrigin): Promise<ActionOutcome<SyncOutcome>> {
  const from = originOf(origin);
  const token = await sessionToken(from);
  const res = await requestSync(token);
  if (!isOk(res, 200, 201)) return failure(from, "sync", res);
  const outcome = toSyncResult(res.body);
  return outcome ? { ok: true, data: outcome } : unreadable();
}

/** R24: desvincula; la API borra el UID y los personajes que vinieron de Enka. */
export async function unlinkAction(): Promise<ActionOutcome<null>> {
  const token = await sessionToken("cuenta");
  const res = await requestUnlink(token);
  return isOk(res, 204) ? OK_NULL : failure("cuenta", "unlink", res);
}

/** R23: quita un personaje guardado. Un 404 es el mismo resultado: ya no estaba. */
export async function removeCharacterAction(characterId: number): Promise<ActionOutcome<null>> {
  const token = await sessionToken("mis-personajes");
  if (!Number.isInteger(characterId) || characterId <= 0) {
    return { ok: false, error: "Ese personaje no existe." };
  }
  const res = await requestRemoveCharacter(token, characterId);
  return isOk(res, 204, 404) ? OK_NULL : failure("mis-personajes", "remove", res);
}
