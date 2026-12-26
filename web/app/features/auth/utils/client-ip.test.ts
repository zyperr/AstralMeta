import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const SECRET = "secreto-compartido";
const ENV = { secret: SECRET, headerName: "x-real-ip" };

// El aviso es "una vez por proceso": cada test recarga el módulo.
async function load() {
  return (await import("./client-ip")).buildClientIpHeaders;
}

describe("buildClientIpHeaders", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it.each(["203.0.113.7", "2001:db8::1", "  203.0.113.7  "])("envía la IP %j", async (ip) => {
    const build = await load();
    expect(build(new Headers({ "x-real-ip": ip }), ENV)).toEqual({
      "x-client-ip": ip.trim(),
      "x-web-proxy-secret": SECRET,
    });
  });

  it("recorta el secreto", async () => {
    const build = await load();
    const headers = new Headers({ "x-real-ip": "203.0.113.7" });
    expect(build(headers, { ...ENV, secret: ` ${SECRET}\n` })["x-web-proxy-secret"]).toBe(SECRET);
  });

  it.each([
    "no-es-una-ip",
    "203.0.113.7, 10.0.0.1",
    "203.0.113.7:8080",
    "[2001:db8::1]",
    "999.1.1.1",
    "",
  ])("no envía nada con %j", async (value) => {
    const build = await load();
    expect(build(new Headers({ "x-real-ip": value }), ENV)).toEqual({});
  });

  it("no envía nada si falta el header", async () => {
    const build = await load();
    expect(build(new Headers(), ENV)).toEqual({});
  });

  it("un x-forwarded-for falsificado no cambia la IP enviada", async () => {
    const build = await load();
    const headers = new Headers({
      "x-forwarded-for": "1.2.3.4",
      "x-client-ip": "5.6.7.8",
      "x-real-ip": "203.0.113.7",
    });
    expect(build(headers, ENV)["x-client-ip"]).toBe("203.0.113.7");
    expect(build(new Headers({ "x-forwarded-for": "1.2.3.4" }), ENV)).toEqual({});
  });

  it.each([undefined, "", "   "])("no envía nada con el secreto %j", async (secret) => {
    const build = await load();
    const headers = new Headers({ "x-real-ip": "203.0.113.7" });
    expect(build(headers, { ...ENV, secret })).toEqual({});
  });

  it.each([undefined, ""])("no adivina el header si el nombre es %j", async (headerName) => {
    const build = await load();
    const headers = new Headers({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "1.2.3.4" });
    expect(build(headers, { secret: SECRET, headerName })).toEqual({});
  });

  it("no lanza con un nombre de header inválido", async () => {
    const build = await load();
    expect(build(new Headers(), { secret: SECRET, headerName: "x real ip" })).toEqual({});
  });

  it("en producción avisa una sola vez, nombrando lo que falta y sin valores", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const build = await load();
    build(new Headers(), { secret: SECRET, headerName: undefined });
    build(new Headers(), { secret: undefined, headerName: undefined });

    expect(console.warn).toHaveBeenCalledTimes(1);
    const message = String(vi.mocked(console.warn).mock.calls[0]);
    expect(message).toContain("CLIENT_IP_HEADER");
    expect(message).not.toContain("WEB_PROXY_SECRET");
    expect(message).not.toContain(SECRET);
    expect(message).toContain("comparten el límite de intentos");
  });

  it("nombra las dos variables si faltan ambas", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const build = await load();
    build(new Headers(), {});
    const message = String(vi.mocked(console.warn).mock.calls[0]);
    expect(message).toContain("WEB_PROXY_SECRET");
    expect(message).toContain("CLIENT_IP_HEADER");
  });

  it("no avisa en desarrollo ni con la configuración completa", async () => {
    vi.stubEnv("NODE_ENV", "development");
    const dev = await load();
    dev(new Headers(), {});
    vi.stubEnv("NODE_ENV", "production");
    dev(new Headers(), ENV);
    expect(console.warn).not.toHaveBeenCalled();
  });
});
