import type {
  GameAccount,
  GameAccountState,
  PendingLink,
  SyncOutcome,
  VerifyOutcome,
} from "../interfaces/player-character.interface";

/** Único lugar que conoce el formato de las respuestas de /game-account. Un cuerpo desconocido devuelve null. */

const UID = /^[1-9]\d{8}$/;
/** Alfabeto del código (T4): sin 0, 1, I, L ni O. */
const CODE = /^AM-[2-9A-HJKMNP-Z]{6}$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isIso = (value: unknown): value is string => typeof value === "string" && !Number.isNaN(Date.parse(value));
const isIsoOrNull = (value: unknown): value is string | null => value === null || isIso(value);
const isCount = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;

function toAccount(value: unknown): GameAccount | null {
  if (!isRecord(value)) return null;
  const { uid, apodo, nivel, verificadaEn, sincronizadaEn, proximaEn } = value;
  if (
    typeof uid !== "string" ||
    !UID.test(uid) ||
    typeof apodo !== "string" ||
    !isCount(nivel) ||
    !isIso(verificadaEn) ||
    !isIsoOrNull(sincronizadaEn) ||
    !isIsoOrNull(proximaEn)
  ) {
    return null;
  }
  return { uid, nickname: apodo, level: nivel, verifiedAt: verificadaEn, syncedAt: sincronizadaEn, nextSyncAt: proximaEn };
}

function toPending(value: unknown): PendingLink | null {
  if (!isRecord(value)) return null;
  const { uid, codigo, venceEn } = value;
  if (typeof uid !== "string" || !UID.test(uid) || typeof codigo !== "string" || !CODE.test(codigo) || !isIso(venceEn)) {
    return null;
  }
  return { uid, code: codigo, expiresAt: venceEn };
}

/** Ids de los personajes de `conflictos`; null si la lista o alguno de sus elementos no tiene la forma. */
function toConflictIds(value: unknown): number[] | null {
  if (!Array.isArray(value)) return null;
  const ids: number[] = [];
  for (const item of value) {
    const id = isRecord(item) ? item.characterId : undefined;
    if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) return null;
    ids.push(id);
  }
  return ids;
}

/** GET /game-account → `{ cuenta, pendiente }`. */
export function toGameAccountState(body: unknown): GameAccountState | null {
  if (!isRecord(body) || !("cuenta" in body) || !("pendiente" in body)) return null;
  const account = body.cuenta === null ? null : toAccount(body.cuenta);
  const pending = body.pendiente === null ? null : toPending(body.pendiente);
  if ((body.cuenta !== null && !account) || (body.pendiente !== null && !pending)) return null;
  return { account, pending };
}

/** POST /game-account/link → el código para poner en la firma. */
export const toLinkResult = (body: unknown): PendingLink | null => toPending(body);

/** POST /game-account/verify → la cuenta y cuántos personajes llegaron. */
export function toVerifyResult(body: unknown): VerifyOutcome | null {
  if (!isRecord(body)) return null;
  const account = toAccount(body.cuenta);
  const conflicts = toConflictIds(body.conflictos);
  if (!account || !conflicts || typeof body.mostrados !== "boolean" || !isCount(body.guardados)) return null;
  return { account, shown: body.mostrados, saved: body.guardados, conflicts };
}

/** POST /game-account/sync. */
export function toSyncResult(body: unknown): SyncOutcome | null {
  if (!isRecord(body)) return null;
  const conflicts = toConflictIds(body.conflictos);
  if (
    !conflicts ||
    typeof body.mostrados !== "boolean" ||
    !isCount(body.guardados) ||
    !isIsoOrNull(body.sincronizadoEn) ||
    !isIsoOrNull(body.proximaEn)
  ) {
    return null;
  }
  return {
    shown: body.mostrados,
    saved: body.guardados,
    conflicts,
    syncedAt: body.sincronizadoEn,
    nextSyncAt: body.proximaEn,
  };
}
