import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT ${path}`);
  }),
}));

import { cookies } from "next/headers";
import { ServiceUnavailableError } from "../utils/service-unavailable";
import { getAccess, getSessionToken, requireAdmin } from "./session.service";

const fetchMock = vi.fn<typeof fetch>();
const user = { id: "1", email: "ana@example.com", role: "admin" };

function withCookie(value?: string) {
  vi.mocked(cookies).mockResolvedValue({
    get: (name: string) =>
      name === "access_token" && value !== undefined ? { name, value } : undefined,
  } as never);
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
  withCookie("aaa.bbb");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("getSessionToken", () => {
  it("devuelve el token de la cookie", async () => {
    expect(await getSessionToken()).toBe("aaa.bbb");
  });

  it.each([
    ["sin cookie", undefined],
    ["con cookie vacía", ""],
    ["con cookie mal formada", "a; role=admin"],
  ])("devuelve null %s", async (_, value) => {
    withCookie(value);
    expect(await getSessionToken()).toBeNull();
  });
});

describe("getAccess", () => {
  it.each([
    ["sin cookie", undefined],
    ["con cookie vacía", ""],
    ["con cookie mal formada", "a; role=admin"],
  ])("es anónimo %s, sin llamar a la API", async (_, value) => {
    withCookie(value);
    expect(await getAccess()).toEqual({ status: "anonymous" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("requireAdmin", () => {
  it("devuelve el admin con solo email y role", async () => {
    fetchMock.mockResolvedValue(Response.json(user));
    expect(await requireAdmin()).toEqual({ email: "ana@example.com", role: "admin" });
  });

  it("manda al login al anónimo", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 401 }));
    await expect(requireAdmin()).rejects.toThrow("REDIRECT /ingresar?next=/admin");
  });

  it("deniega el rol user", async () => {
    fetchMock.mockResolvedValue(Response.json({ ...user, role: "user" }));
    await expect(requireAdmin()).rejects.toThrow("REDIRECT /admin/denegado");
  });

  it.each([
    ["503", async () => new Response(null, { status: 503 })],
    ["red caída", async () => Promise.reject(new TypeError("fetch failed"))],
  ])("con %s falla sin redirigir", async (_, respond) => {
    fetchMock.mockImplementation(respond);
    await expect(requireAdmin()).rejects.toBeInstanceOf(ServiceUnavailableError);
  });
});
