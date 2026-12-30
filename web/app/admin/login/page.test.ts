import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  redirect: vi.fn((path: string) => {
    throw new Error(`REDIRECT ${path}`);
  }),
}));

import LoginPage from "./page";

describe("/admin/login (R19)", () => {
  it("redirige a /ingresar y vuelve al panel después", () => {
    expect(() => LoginPage()).toThrow("REDIRECT /ingresar?next=/admin");
  });
});
