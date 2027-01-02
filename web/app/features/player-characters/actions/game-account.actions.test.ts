import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.API_URL = "http://api.test/";
});
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("next/cache", () => ({ refresh: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT ${path}`);
  }),
}));

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  linkUidAction,
  removeCharacterAction,
  syncCharactersAction,
  unlinkAction,
  verifyLinkAction,
} from "./game-account.actions";
import { accountApi, CODE, pendingApi, UID } from "../utils/__fixtures__/player-characters";

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const store = { get: vi.fn() };
const LOGIN_CUENTA = "/ingresar?next=/cuenta";
const LOGIN_PERSONAJES = "/ingresar?next=/mis-personajes";
const UNAVAILABLE = "El servicio no está disponible. Probá de nuevo en unos minutos.";

function withToken(value?: string) {
  store.get.mockImplementation((name: string) =>
    name === "access_token" && value !== undefined ? { name, value } : undefined,
  );
}
const TOKEN = "a".repeat(32) + "." + "b".repeat(20);

function reply(status: number, body?: unknown, headers: Record<string, string> = {}) {
  fetchMock.mockResolvedValueOnce(
    new Response(body === undefined ? null : JSON.stringify(body), { status, headers }),
  );
}

function sent(call = 0) {
  const [url, init] = fetchMock.mock.calls[call];
  return {
    request: `${init.method} ${url}`,
    cookie: new Headers(init.headers).get("cookie"),
    body: init.body === undefined ? undefined : JSON.parse(String(init.body)),
  };
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.mocked(cookies).mockResolvedValue(store as never);
  withToken(TOKEN);
});
afterEach(() => {
  fetchMock.mockReset();
  vi.mocked(redirect).mockClear();
  vi.mocked(refresh).mockClear();
  vi.unstubAllGlobals();
});

describe("toda acción exige la sesión (se puede invocar con un POST directo)", () => {
  it.each([
    ["linkUidAction", () => linkUidAction(UID), LOGIN_CUENTA],
    ["verifyLinkAction", () => verifyLinkAction(), LOGIN_CUENTA],
    ["unlinkAction", () => unlinkAction(), LOGIN_CUENTA],
    ["syncCharactersAction (cuenta)", () => syncCharactersAction("cuenta"), LOGIN_CUENTA],
    ["syncCharactersAction (mis-personajes)", () => syncCharactersAction("mis-personajes"), LOGIN_PERSONAJES],
    ["removeCharacterAction", () => removeCharacterAction(1102), LOGIN_PERSONAJES],
  ])("%s sin sesión redirige al ingreso y no llama a la API", async (_name, run, login) => {
    withToken(undefined);
    await expect(run()).rejects.toThrow(`REDIRECT ${login}`);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("un 401 de la API (sesión vencida) también redirige", async () => {
    reply(401, { message: "Unauthorized" });
    await expect(syncCharactersAction("mis-personajes")).rejects.toThrow(`REDIRECT ${LOGIN_PERSONAJES}`);
  });
});

describe("linkUidAction", () => {
  it("pide el código con el UID y la sesión; devuelve el modelo", async () => {
    reply(201, pendingApi());
    const result = await linkUidAction(UID);

    expect(sent()).toEqual({ request: "POST http://api.test/game-account/link", cookie: `access_token=${TOKEN}`, body: { uid: UID } });
    expect(result).toEqual({ ok: true, data: { uid: UID, code: CODE, expiresAt: "2026-12-31T14:00:00.000Z" } });
  });

  it.each(["12345", "012345678", "61234567a", "", "6123456789"])("rechaza el UID %j sin llamar a la API", async (uid) => {
    const result = await linkUidAction(uid);
    expect(result.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("un UID que no es texto se rechaza", async () => {
    const result = await linkUidAction(612345678 as unknown as string);
    expect(result.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("409 cuenta_ya_vinculada", async () => {
    reply(409, { message: "x", codigo: "cuenta_ya_vinculada" });
    expect(await linkUidAction(UID)).toEqual({ ok: false, error: "Ya vinculaste un UID. Desvinculalo para usar otro.", codigo: "cuenta_ya_vinculada" });
  });

  it("429 con Retry-After", async () => {
    reply(429, {}, { "retry-after": "600" });
    expect(await linkUidAction(UID)).toEqual({ ok: false, error: "Pediste demasiados códigos. Probá de nuevo en 10 minutos.", retryAfter: 600 });
  });

  it("API caída", async () => {
    fetchMock.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    expect(await linkUidAction(UID)).toEqual({ ok: false, error: UNAVAILABLE });
  });

  it("un 201 con cuerpo desconocido no se acepta", async () => {
    reply(201, { uid: UID });
    const result = await linkUidAction(UID);
    expect(result.ok).toBe(false);
  });
});

describe("verifyLinkAction", () => {
  it("verifica sin cuerpo (usa el UID pendiente, no uno del cliente)", async () => {
    reply(200, { cuenta: accountApi(), mostrados: true, guardados: 3, reemplazados: [] });
    const result = await verifyLinkAction();

    expect(sent()).toEqual({ request: "POST http://api.test/game-account/verify", cookie: `access_token=${TOKEN}`, body: undefined });
    expect(result).toMatchObject({ ok: true, data: { shown: true, saved: 3, replaced: [] } });
  });

  it("código no visible: conserva el código y da la espera", async () => {
    reply(409, { message: "x", codigo: "codigo_no_visible" }, { "retry-after": "48" });
    expect(await verifyLinkAction()).toMatchObject({ ok: false, codigo: "codigo_no_visible", retryAfter: 48 });
  });

  it("Enka no disponible", async () => {
    reply(503, { message: "x", codigo: "enka_no_disponible" }, { "retry-after": "60" });
    expect(await verifyLinkAction()).toMatchObject({ ok: false, codigo: "enka_no_disponible", retryAfter: 60 });
  });
});

describe("syncCharactersAction", () => {
  const body = { mostrados: true, guardados: 5, reemplazados: [], sincronizadoEn: "2026-12-30T14:05:00.000Z", proximaEn: "2026-12-30T14:06:00.000Z" };

  it("sincroniza con la sesión", async () => {
    reply(200, body);
    const result = await syncCharactersAction("mis-personajes");
    expect(sent().request).toBe("POST http://api.test/game-account/sync");
    expect(sent().cookie).toBe(`access_token=${TOKEN}`);
    expect(result).toEqual({
      ok: true,
      data: { shown: true, saved: 5, replaced: [], syncedAt: "2026-12-30T14:05:00.000Z", nextSyncAt: "2026-12-30T14:06:00.000Z" },
    });
  });

  it("un origen desconocido se trata como /mis-personajes", async () => {
    withToken(undefined);
    await expect(syncCharactersAction("otra" as never)).rejects.toThrow(`REDIRECT ${LOGIN_PERSONAJES}`);
  });

  it("429: la espera sale del Retry-After", async () => {
    reply(429, {}, { "retry-after": "30" });
    expect(await syncCharactersAction("cuenta")).toEqual({ ok: false, error: "Enka pide esperar entre consultas. Probá de nuevo en 30 segundos.", retryAfter: 30 });
  });

  it("un 409 cuenta_cambio no inventa datos", async () => {
    reply(409, { codigo: "cuenta_cambio" });
    expect(await syncCharactersAction("cuenta")).toMatchObject({ ok: false, codigo: "cuenta_cambio" });
  });
});

describe("unlinkAction", () => {
  it("DELETE game-account y 204", async () => {
    reply(204);
    expect(await unlinkAction()).toEqual({ ok: true, data: null });
    expect(sent()).toEqual({ request: "DELETE http://api.test/game-account", cookie: `access_token=${TOKEN}`, body: undefined });
  });

  it("si falla, no dice que se borró", async () => {
    reply(503, {});
    expect(await unlinkAction()).toEqual({ ok: false, error: UNAVAILABLE });
  });
});

describe("removeCharacterAction", () => {
  it("DELETE del personaje por su id", async () => {
    reply(204);
    expect(await removeCharacterAction(1102)).toEqual({ ok: true, data: null });
    expect(sent().request).toBe("DELETE http://api.test/player-characters/1102");
  });

  it("404: ya no estaba guardado, el resultado es el mismo", async () => {
    reply(404, { message: "x" });
    expect(await removeCharacterAction(1102)).toEqual({ ok: true, data: null });
  });

  it.each([0, -1, 1.5, Number.NaN, "1102" as unknown as number])("rechaza el id %j sin llamar a la API", async (id) => {
    expect((await removeCharacterAction(id)).ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("las acciones no refrescan desde el servidor", () => {
  // Un refresh() del servidor mientras el cliente navega corta el stream y muestra error.tsx
  // (L34 de la US-24): el cliente refresca solo si sigue en la página.
  it.each([
    ["link", async () => { reply(201, pendingApi()); await linkUidAction(UID); }],
    ["verify", async () => { reply(200, { cuenta: accountApi(), mostrados: true, guardados: 1, reemplazados: [] }); await verifyLinkAction(); }],
    ["unlink", async () => { reply(204); await unlinkAction(); }],
    ["remove", async () => { reply(204); await removeCharacterAction(1102); }],
  ])("%s", async (_name, run) => {
    await run();
    expect(refresh).not.toHaveBeenCalled();
  });
});
