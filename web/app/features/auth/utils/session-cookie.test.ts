import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SESSION_COOKIE,
  clearedCookie,
  isTokenShape,
  issuedCookie,
  parseSessionCookie,
} from "./session-cookie";

function attributes(cookie: object) {
  return Object.fromEntries(
    Object.entries(cookie).filter(([key]) => key !== "value" && key !== "maxAge"),
  );
}

describe("opciones de la cookie de sesión", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("emite una cookie httpOnly, strict, en la raíz y sin domain", () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(issuedCookie("abc.def.ghi", 28800)).toEqual({
      name: "access_token",
      value: "abc.def.ghi",
      maxAge: 28800,
      httpOnly: true,
      sameSite: "strict",
      secure: false,
      path: "/",
    });
    expect(SESSION_COOKIE).toBe("access_token");
  });

  it("para borrar usa valor vacío y maxAge 0", () => {
    const cookie = clearedCookie();
    expect(cookie.value).toBe("");
    expect(cookie.maxAge).toBe(0);
  });

  it.each([
    ["development", false],
    ["production", true],
  ])("en %s emite y borra con los mismos atributos", (nodeEnv, secure) => {
    vi.stubEnv("NODE_ENV", nodeEnv);
    const issued = issuedCookie("abc", 10);
    const cleared = clearedCookie();
    expect(attributes(cleared)).toEqual(attributes(issued));
    expect(issued.secure).toBe(secure);
    expect(issued).not.toHaveProperty("domain");
    expect(cleared).not.toHaveProperty("domain");
  });
});

describe("isTokenShape", () => {
  it("acepta un JWT", () => {
    expect(isTokenShape("eyJh.eyJz-_.sig~1")).toBe(true);
    expect(isTokenShape("a".repeat(4096))).toBe(true);
  });

  it.each(["", "a b", "a;role=admin", "a=b", "a,b", "a\r\nX: y", "ñ", '"a"'])(
    "rechaza %j",
    (value) => {
      expect(isTokenShape(value)).toBe(false);
    },
  );

  it("rechaza un valor demasiado largo", () => {
    expect(isTokenShape("a".repeat(4097))).toBe(false);
  });
});

describe("parseSessionCookie", () => {
  const valid = "access_token=aaa.bbb.ccc; Max-Age=28800; Path=/; HttpOnly; SameSite=Strict";

  it("lee el token y la duración", () => {
    expect(parseSessionCookie([valid])).toEqual({ token: "aaa.bbb.ccc", maxAge: 28800 });
  });

  it("la busca entre varias y no distingue mayúsculas en los atributos", () => {
    expect(
      parseSessionCookie(["otra=1; Max-Age=5", "access_token=aaa; path=/; max-age=60"]),
    ).toEqual({ token: "aaa", maxAge: 60 });
  });

  it.each([
    ["sin cookies", []],
    ["con otro nombre parecido", ["xaccess_token=aaa; Max-Age=60"]],
    ["de borrado vacía", ["access_token=; Max-Age=0; Path=/"]],
    ["con Max-Age=0", ["access_token=aaa; Max-Age=0"]],
    ["sin Max-Age", ["access_token=aaa; Path=/"]],
    ["con Max-Age negativo", ["access_token=aaa; Max-Age=-1"]],
    ["con Max-Age decimal", ["access_token=aaa; Max-Age=1.5"]],
    ["con Max-Age ilegible", ["access_token=aaa; Max-Age=pronto"]],
    ["con forma inválida", ["access_token=a b; Max-Age=60"]],
  ])("devuelve null %s", (_, setCookies) => {
    expect(parseSessionCookie(setCookies)).toBeNull();
  });
});
