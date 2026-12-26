import { describe, expect, it } from "vitest";
import { decideAccess } from "./access";

const user = { id: "3f0c", email: "ana@example.com", role: "admin" };

describe("decideAccess", () => {
  it("admite a un admin y solo conserva email y role", () => {
    expect(decideAccess({ status: 200, body: { ...user, passwordHash: "x" } })).toEqual({
      status: "admin",
      user: { email: "ana@example.com", role: "admin" },
    });
  });

  it("deniega el rol user", () => {
    expect(decideAccess({ status: 200, body: { ...user, role: "user" } })).toEqual({
      status: "denied",
      user: { email: "ana@example.com", role: "user" },
    });
  });

  it("con 401 es anónimo", () => {
    expect(decideAccess({ status: 401, body: undefined })).toEqual({ status: "anonymous" });
  });

  it.each([null, 204, 302, 400, 403, 404, 429, 500, 503])(
    "con el estado %j no está disponible aunque el cuerpo parezca válido",
    (status) => {
      expect(decideAccess({ status, body: user })).toEqual({ status: "unavailable" });
    },
  );

  it.each([
    ["sin cuerpo", undefined],
    ["nulo", null],
    ["texto", "admin"],
    ["lista", [user]],
    ["sin id", { email: user.email, role: "admin" }],
    ["sin email", { id: user.id, role: "admin" }],
    ["con email vacío", { ...user, email: "" }],
    ["con rol desconocido", { ...user, role: "superadmin" }],
    ["sin rol", { id: user.id, email: user.email }],
  ])("con un 200 %s no está disponible", (_, body) => {
    expect(decideAccess({ status: 200, body })).toEqual({ status: "unavailable" });
  });
});
