import { describe, expect, it } from "vitest";
import { parsePutBody, saveFailure } from "./save.errors";

const BODY = {
  nivel: 80,
  ascension: 6,
  eidolon: 0,
  mejoradoId: null,
  varianteId: 1102,
  trazas: [{ pointId: 1102001, nivel: 6 }],
  conoDeLuz: { id: 23001, nivel: 80, ascension: 6, superposicion: 1 },
  reliquias: [{ ranura: "BODY", id: 61061, nivel: 15, principal: 1, substats: [{ afijoId: 2, cantidad: 2, mejoras: 1 }] }],
};

describe("validar el cuerpo que llega del navegador (punto 7)", () => {
  it("un cuerpo válido pasa tal cual", () => {
    expect(parsePutBody(BODY)).toEqual(BODY);
    expect(parsePutBody({ ...BODY, conoDeLuz: null, reliquias: [], mejoradoId: 1 })).toMatchObject({ conoDeLuz: null, mejoradoId: 1 });
  });

  it("descarta los campos de más: el servidor no los admite", () => {
    expect(parsePutBody({ ...BODY, origen: "enka", valor: 3 })).toEqual(BODY);
    expect(parsePutBody({ ...BODY, trazas: [{ pointId: 1, nivel: 1, extra: true }] })?.trazas).toEqual([{ pointId: 1, nivel: 1 }]);
  });

  it("versionEsperada: la fecha o null pasan; sin el campo no se agrega (JD-B-001)", () => {
    expect(parsePutBody({ ...BODY, versionEsperada: "2027-01-10T12:00:00.123Z" })).toEqual({ ...BODY, versionEsperada: "2027-01-10T12:00:00.123Z" });
    expect(parsePutBody({ ...BODY, versionEsperada: null })).toEqual({ ...BODY, versionEsperada: null });
    expect(parsePutBody(BODY)).not.toHaveProperty("versionEsperada");
  });

  it.each([
    ["versionEsperada número", { ...BODY, versionEsperada: 1 }],
    ["versionEsperada sin hora", { ...BODY, versionEsperada: "2027-01-10" }],
    ["versionEsperada texto", { ...BODY, versionEsperada: "ayer" }],
    ["versionEsperada larguísima", { ...BODY, versionEsperada: `2027-01-10T12:00:00.123Z${"0".repeat(100)}` }],
    ["no es un objeto", null],
    ["es una lista", []],
    ["nivel texto", { ...BODY, nivel: "80" }],
    ["nivel decimal", { ...BODY, nivel: 80.5 }],
    ["nivel enorme", { ...BODY, nivel: 1e9 }],
    ["ascensión negativa", { ...BODY, ascension: -1 }],
    ["mejoradoId texto", { ...BODY, mejoradoId: "1" }],
    ["varianteId 0", { ...BODY, varianteId: 0 }],
    ["trazas no es lista", { ...BODY, trazas: {} }],
    ["demasiadas trazas", { ...BODY, trazas: Array.from({ length: 101 }, (_, i) => ({ pointId: i + 1, nivel: 1 })) }],
    ["traza con id 0", { ...BODY, trazas: [{ pointId: 0, nivel: 1 }] }],
    ["cono sin id", { ...BODY, conoDeLuz: { nivel: 1, ascension: 0, superposicion: 1 } }],
    ["cono no es objeto", { ...BODY, conoDeLuz: 5 }],
    ["ranura desconocida", { ...BODY, reliquias: [{ ...BODY.reliquias[0], ranura: "HAT" }] }],
    ["siete reliquias", { ...BODY, reliquias: Array.from({ length: 7 }, () => BODY.reliquias[0]) }],
    ["siete substats", { ...BODY, reliquias: [{ ...BODY.reliquias[0], substats: Array.from({ length: 7 }, () => ({ afijoId: 1, cantidad: 1, mejoras: 0 })) }] }],
    ["falta una lista", { ...BODY, reliquias: undefined }],
  ])("rechaza: %s", (_name, value) => {
    expect(parsePutBody(value)).toBeNull();
  });
});

describe("errores del guardado (PUT /player-characters/:id)", () => {
  const fail = (status: number | null, body: unknown = undefined, retryAfter: string | null = null) => saveFailure({ status, body, retryAfter });

  it("build_invalida: cada problema con su campo y el conteo", () => {
    const errors = [
      { campo: "nivel", mensaje: "El nivel tiene que estar entre 1 y 80." },
      { campo: "reliquias.HEAD.substats", mensaje: "Una pieza tiene como mucho 3 mejoras." },
    ];
    expect(fail(400, { message: ["x"], codigo: "build_invalida", errores: errors })).toEqual({
      error: "No se guardó nada: hay 2 cosas por corregir.",
      codigo: "build_invalida",
      errors,
    });
    expect(fail(400, { codigo: "build_invalida", errores: [errors[0]] }).error).toBe("No se guardó nada: hay 1 cosa por corregir.");
  });

  it("build_invalida sin lista legible no se hace pasar por una lista vacía", () => {
    expect(fail(400, { codigo: "build_invalida", errores: "x" })).toMatchObject({ codigo: "cuerpo_invalido" });
    expect(fail(400, { codigo: "build_invalida", errores: [{ campo: 1 }] })).toMatchObject({ codigo: "cuerpo_invalido" });
  });

  it("un 400 de forma inválida (no debería provocarlo el editor) no pierde nada", () => {
    const out = fail(400, { statusCode: 400, message: ["nivel debe ser un número entero"], error: "Bad Request" });
    expect(out.codigo).toBe("cuerpo_invalido");
    expect(out.error).toContain("No perdiste nada");
    expect(out.error).not.toContain("nivel debe ser");
  });

  it("personaje_desconocido", () => {
    expect(fail(404, { codigo: "personaje_desconocido", message: "x" })).toEqual({
      error: "AstralMeta todavía no tiene a este personaje en su catálogo, así que no se puede guardar. No perdiste nada de lo que cargaste.",
      codigo: "personaje_desconocido",
    });
  });

  it("personaje_cambiado: cambió en otra pestaña o con una sincronización; recargar, sin perder lo editado (JD-B-001)", () => {
    expect(fail(409, { codigo: "personaje_cambiado", message: "x" })).toEqual({
      error: "Este personaje cambió en otra pestaña o con una sincronización. Recargá la página para ver la versión nueva; lo que editaste acá no se guardó.",
      codigo: "personaje_cambiado",
    });
    expect(fail(409, { codigo: "otro" }).codigo).toBe("error_desconocido");
  });

  it("sesión vencida: no se redirige, el borrador sigue en pantalla", () => {
    expect(fail(401)).toEqual({
      error: "Tu sesión venció. No perdiste nada: iniciá sesión en otra pestaña y volvé a tocar Guardar.",
      codigo: "sesion_vencida",
    });
  });

  it("503, 5xx y sin respuesta: el servicio no está disponible y se puede reintentar", () => {
    for (const status of [503, 500, 502, null]) {
      expect(fail(status)).toEqual({
        error: "No pudimos guardar: el servicio no está disponible. No perdiste nada: probá de nuevo en unos minutos.",
        codigo: "no_disponible",
      });
    }
  });

  it("429: espera con el Retry-After", () => {
    expect(fail(429, {}, "45")).toEqual({
      error: "Estás guardando muy seguido. Probá de nuevo en 45 segundos; no perdiste nada.",
      codigo: "demasiados_pedidos",
      retryAfter: 45,
    });
    expect(fail(429).error).toContain("en unos segundos");
  });

  it("cualquier otro estado: un mensaje genérico que tampoco pierde nada", () => {
    expect(fail(418)).toEqual({ error: "No pudimos guardar. No perdiste nada: probá de nuevo en unos minutos.", codigo: "error_desconocido" });
  });

  it("el texto de la API no se muestra: solo manda el código", () => {
    expect(fail(409, { message: "Detalle interno con datos", codigo: "otro" }).error).not.toContain("Detalle");
  });
});
