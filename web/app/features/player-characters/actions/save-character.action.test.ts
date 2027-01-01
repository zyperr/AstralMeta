import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.API_URL = "http://api.test/";
});
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn(), headers: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT ${path}`);
  }),
}));

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { saveCharacterAction } from "./save-character.action";
import { characterApi } from "../utils/__fixtures__/player-characters";

const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const store = { get: vi.fn() };
const TOKEN = "a".repeat(32) + "." + "b".repeat(20);

const BODY = {
  nivel: 80,
  ascension: 6,
  eidolon: 1,
  mejoradoId: null,
  varianteId: 1102,
  trazas: [{ pointId: 1102001, nivel: 6 }],
  conoDeLuz: { id: 23001, nivel: 80, ascension: 6, superposicion: 1 },
  reliquias: [],
};

function withToken(value?: string) {
  store.get.mockImplementation((name: string) => (name === "access_token" && value !== undefined ? { name, value } : undefined));
}
const reply = (status: number, body?: unknown, headers: Record<string, string> = {}) =>
  fetchMock.mockResolvedValueOnce(new Response(body === undefined ? null : JSON.stringify(body), { status, headers }));

const logs = {
  error: vi.spyOn(console, "error").mockImplementation(() => undefined),
  warn: vi.spyOn(console, "warn").mockImplementation(() => undefined),
  log: vi.spyOn(console, "log").mockImplementation(() => undefined),
};

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.mocked(cookies).mockResolvedValue(store as never);
  withToken(TOKEN);
});
afterEach(() => {
  fetchMock.mockReset();
  vi.mocked(redirect).mockClear();
  Object.values(logs).forEach((spy) => spy.mockClear());
  vi.unstubAllGlobals();
});

describe("saveCharacterAction", () => {
  it("hace el PUT con la sesión y devuelve el personaje ya guardado", async () => {
    reply(200, { personaje: characterApi({ origen: "manual" }) });
    const result = await saveCharacterAction(1102, BODY);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toMatchObject({ id: 1102, source: "manual", level: 80 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(`${init.method} ${url}`).toBe("PUT http://api.test/player-characters/1102");
    expect(new Headers(init.headers).get("cookie")).toBe(`access_token=${TOKEN}`);
    expect(JSON.parse(String(init.body))).toEqual(BODY);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("reenvía versionEsperada (fecha o null) y traduce el 409 personaje_cambiado (JD-B-001)", async () => {
    reply(200, { personaje: characterApi() });
    await saveCharacterAction(1102, { ...BODY, versionEsperada: "2027-01-10T12:00:00.123Z" });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toEqual({ ...BODY, versionEsperada: "2027-01-10T12:00:00.123Z" });

    reply(409, { message: "x", codigo: "personaje_cambiado" });
    const result = await saveCharacterAction(1102, { ...BODY, versionEsperada: null });
    expect(JSON.parse(String(fetchMock.mock.calls[1][1].body))).toEqual({ ...BODY, versionEsperada: null });
    expect(result).toEqual({ ok: false, error: "Este personaje cambió en otra pestaña o con una sincronización. Recargá la página para ver la versión nueva; lo que editaste acá no se guardó.", codigo: "personaje_cambiado" });
  });

  it("no reenvía lo que sobra en el cuerpo", async () => {
    reply(200, { personaje: characterApi() });
    await saveCharacterAction(1102, { ...BODY, origen: "enka", extra: 1 });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body))).toEqual(BODY);
  });

  it("sin sesión no redirige (se perdería el borrador) ni llama a la API", async () => {
    withToken(undefined);
    expect(await saveCharacterAction(1102, BODY)).toMatchObject({ ok: false, codigo: "sesion_vencida" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(redirect).not.toHaveBeenCalled();
  });

  it("un 401 de la API (sesión vencida) tampoco redirige", async () => {
    reply(401, { message: "Unauthorized" });
    expect(await saveCharacterAction(1102, BODY)).toMatchObject({ ok: false, codigo: "sesion_vencida" });
    expect(redirect).not.toHaveBeenCalled();
  });

  it.each([0, -1, 1.5, Number.NaN, "1102", null, undefined, 2 ** 40])("un id inválido (%s) no llama a la API", async (id) => {
    const result = await saveCharacterAction(id as number, BODY);
    expect(result).toMatchObject({ ok: false, codigo: "cuerpo_invalido" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([null, [], "x", { ...BODY, nivel: "80" }, { ...BODY, reliquias: [{}] }])("un cuerpo inválido no llama a la API", async (body) => {
    expect(await saveCharacterAction(1102, body)).toMatchObject({ ok: false, codigo: "cuerpo_invalido" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("400 build_invalida: devuelve cada problema con su campo", async () => {
    const errores = [{ campo: "trazas.1102202", mensaje: "La traza 1102202 necesita antes la traza 1102101." }];
    reply(400, { message: ["x"], codigo: "build_invalida", errores });
    expect(await saveCharacterAction(1102, BODY)).toEqual({
      ok: false,
      error: "No se guardó nada: hay 1 cosa por corregir.",
      codigo: "build_invalida",
      errors: errores,
    });
  });

  it("404, 503 y 429 con su espera", async () => {
    reply(404, { codigo: "personaje_desconocido", message: "x" });
    expect(await saveCharacterAction(1102, BODY)).toMatchObject({ ok: false, codigo: "personaje_desconocido" });
    reply(503, { message: "x" });
    expect(await saveCharacterAction(1102, BODY)).toMatchObject({ ok: false, codigo: "no_disponible" });
    reply(429, {}, { "retry-after": "30" });
    expect(await saveCharacterAction(1102, BODY)).toMatchObject({ ok: false, codigo: "demasiados_pedidos", retryAfter: 30 });
  });

  it("sin conexión: el servicio no está disponible, sin perder nada", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    const result = await saveCharacterAction(1102, BODY);
    expect(result).toMatchObject({ ok: false, codigo: "no_disponible" });
    if (!result.ok) expect(result.error).toContain("No perdiste nada");
  });

  it("un 200 con un cuerpo que no se lee: se guardó, y lo dice", async () => {
    reply(200, { algo: "otro" });
    const result = await saveCharacterAction(1102, BODY);
    expect(result).toMatchObject({ ok: false, codigo: "respuesta_ilegible" });
    if (!result.ok) expect(result.error).toContain("Se guardó");
  });

  it("no escribe datos del jugador en los logs, ni con éxito ni con error", async () => {
    reply(200, { personaje: characterApi() });
    await saveCharacterAction(1102, BODY);
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed: 612345678"));
    await saveCharacterAction(1102, BODY);
    const written = JSON.stringify(Object.values(logs).flatMap((spy) => spy.mock.calls));
    expect(written).not.toContain(TOKEN);
    expect(written).not.toContain("61061");
    expect(written).not.toContain("612345678");
    expect(written).not.toContain("trazas");
  });
});
