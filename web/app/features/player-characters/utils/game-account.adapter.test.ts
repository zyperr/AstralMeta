import { describe, expect, it, vi } from "vitest";
import {
  toGameAccountState,
  toLinkResult,
  toSyncResult,
  toVerifyResult,
} from "./game-account.adapter";
import { accountApi, CODE, pendingApi, UID } from "./__fixtures__/player-characters";

describe("toGameAccountState (GET /game-account)", () => {
  it("sin cuenta ni código pendiente", () => {
    expect(toGameAccountState({ cuenta: null, pendiente: null })).toEqual({ account: null, pending: null });
  });

  it("con la cuenta vinculada", () => {
    expect(toGameAccountState({ cuenta: accountApi(), pendiente: null })).toEqual({
      account: {
        uid: UID,
        nickname: "Nadia",
        level: 62,
        verifiedAt: "2026-12-30T14:00:00.000Z",
        syncedAt: "2026-12-30T14:05:00.000Z",
        nextSyncAt: "2026-12-30T14:06:00.000Z",
      },
      pending: null,
    });
  });

  it("con la cuenta que nunca se sincronizó", () => {
    const state = toGameAccountState({ cuenta: accountApi({ sincronizadaEn: null, proximaEn: null }), pendiente: null });
    expect(state?.account).toMatchObject({ syncedAt: null, nextSyncAt: null });
  });

  it("con un código pendiente", () => {
    expect(toGameAccountState({ cuenta: null, pendiente: pendingApi() })).toEqual({
      account: null,
      pending: { uid: UID, code: CODE, expiresAt: "2026-12-31T14:00:00.000Z" },
    });
  });

  it.each([
    ["no es un objeto", "texto"],
    ["es null", null],
    ["es una lista", []],
    ["faltan las dos claves", {}],
    ["cuenta con uid corto", { cuenta: accountApi({ uid: "12345" }), pendiente: null }],
    ["cuenta con uid que empieza con 0", { cuenta: accountApi({ uid: "012345678" }), pendiente: null }],
    ["cuenta sin apodo de texto", { cuenta: accountApi({ apodo: 7 }), pendiente: null }],
    ["cuenta con nivel negativo", { cuenta: accountApi({ nivel: -1 }), pendiente: null }],
    ["cuenta con fecha inválida", { cuenta: accountApi({ verificadaEn: "ayer" }), pendiente: null }],
    ["código con caracteres confundibles", { cuenta: null, pendiente: pendingApi({ codigo: "AM-0O1ILL" }) }],
    ["código sin prefijo", { cuenta: null, pendiente: pendingApi({ codigo: "7K4P2X" }) }],
    ["pendiente sin vencimiento", { cuenta: null, pendiente: pendingApi({ venceEn: undefined }) }],
  ])("rechaza el cuerpo si %s", (_motivo, body) => {
    expect(toGameAccountState(body)).toBeNull();
  });
});

describe("toLinkResult (POST /game-account/link)", () => {
  it("devuelve el código", () => {
    expect(toLinkResult(pendingApi())).toEqual({ uid: UID, code: CODE, expiresAt: "2026-12-31T14:00:00.000Z" });
  });
  it("rechaza un cuerpo desconocido", () => {
    expect(toLinkResult({ uid: UID })).toBeNull();
    expect(toLinkResult(undefined)).toBeNull();
  });
});

describe("toVerifyResult (POST /game-account/verify)", () => {
  it("devuelve la cuenta y cuántos personajes llegaron", () => {
    const result = toVerifyResult({ cuenta: accountApi(), mostrados: true, guardados: 3, conflictos: [] });
    expect(result).toMatchObject({ shown: true, saved: 3, conflicts: [] });
    expect(result?.account.uid).toBe(UID);
  });
  it.each([
    ["guardados no entero", { cuenta: accountApi(), mostrados: true, guardados: 1.5, conflictos: [] }],
    ["mostrados no booleano", { cuenta: accountApi(), mostrados: "si", guardados: 1, conflictos: [] }],
    ["sin cuenta", { mostrados: true, guardados: 1, conflictos: [] }],
    ["conflictos no es lista", { cuenta: accountApi(), mostrados: true, guardados: 1, conflictos: 2 }],
  ])("rechaza si %s", (_motivo, body) => {
    expect(toVerifyResult(body)).toBeNull();
  });
});

describe("toSyncResult (POST /game-account/sync)", () => {
  const body = (over: Record<string, unknown> = {}) => ({
    mostrados: true,
    guardados: 5,
    conflictos: [],
    sincronizadoEn: "2026-12-30T14:05:00.000Z",
    proximaEn: "2026-12-30T14:06:00.000Z",
    ...over,
  });

  it("sincronización normal", () => {
    expect(toSyncResult(body())).toEqual({
      shown: true,
      saved: 5,
      conflicts: [],
      syncedAt: "2026-12-30T14:05:00.000Z",
      nextSyncAt: "2026-12-30T14:06:00.000Z",
    });
  });

  it("showcase vacío: sin cambios y sin fechas", () => {
    expect(toSyncResult(body({ mostrados: false, guardados: 0, sincronizadoEn: null, proximaEn: null }))).toMatchObject({
      shown: false,
      saved: 0,
      syncedAt: null,
      nextSyncAt: null,
    });
  });

  it("los conflictos quedan como los ids de los personajes que se conservaron", () => {
    const result = toSyncResult(body({ conflictos: [{ characterId: 1303, manual: {}, enka: {} }, { characterId: 1304 }] }));
    expect(result?.conflicts).toEqual([1303, 1304]);
  });

  it("rechaza un conflicto sin id de personaje", () => {
    expect(toSyncResult(body({ conflictos: [{ manual: {} }] }))).toBeNull();
  });

  it("rechaza una forma desconocida sin lanzar", () => {
    expect(toSyncResult(body({ guardados: "5" }))).toBeNull();
    expect(toSyncResult(body({ proximaEn: "pronto" }))).toBeNull();
    expect(toSyncResult(null)).toBeNull();
    expect(toSyncResult("ok")).toBeNull();
  });

  it("no escribe en la consola con cuerpos ajenos", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    toSyncResult({ cualquier: "cosa" });
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
