import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));

import { revalidateTag } from "next/cache";
import { POST } from "./route";

const SECRET = "secreto-de-prueba";

function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/revalidate", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("POST /api/revalidate", () => {
  beforeEach(() => {
    vi.stubEnv("REVALIDATE_SECRET", SECRET);
    vi.mocked(revalidateTag).mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("responde 401 si no hay variable de entorno", async () => {
    vi.stubEnv("REVALIDATE_SECRET", "");
    const res = await POST(request({ tags: ["characters"] }, { "x-revalidate-secret": "" }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ message: "No autorizado" });
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("responde 401 si falta el header", async () => {
    const res = await POST(request({ tags: ["characters"] }));
    expect(res.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("responde 401 si el secreto es incorrecto", async () => {
    const res = await POST(request({ tags: ["characters"] }, { "x-revalidate-secret": "otro" }));
    expect(res.status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("responde 400 con tags desconocidos y no invalida nada", async () => {
    const res = await POST(
      request({ tags: ["characters", "nope"] }, { "x-revalidate-secret": SECRET }),
    );
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ message: "Tags desconocidos: nope" });
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("responde 400 con cuerpo inválido", async () => {
    const headers = { "x-revalidate-secret": SECRET };
    for (const body of ["no es json", {}, { tags: [] }, { tags: "characters" }, { tags: [1] }]) {
      const res = await POST(request(body, headers));
      expect(res.status).toBe(400);
    }
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("invalida los tags y responde 200", async () => {
    const res = await POST(
      request(
        { tags: ["characters", "search-index", "characters"] },
        { "x-revalidate-secret": SECRET },
      ),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ revalidated: ["characters", "search-index"] });
    expect(revalidateTag).toHaveBeenCalledTimes(2);
    expect(revalidateTag).toHaveBeenCalledWith("characters", { expire: 0 });
    expect(revalidateTag).toHaveBeenCalledWith("search-index", { expire: 0 });
  });
});
