import { describe, expect, it } from "vitest";
import {
  INITIAL_REGISTRO,
  availabilityFromResponse,
  canContinue,
  cooldownLeft,
  initialAvailability,
  isCode,
  isKeyboardOpen,
  localUsernameProblem,
  passwordProblem,
  passwordRules,
  passwordStrength,
  postLoginPath,
  registroReducer,
  safeNext,
  sanitizeCode,
  usernameSubmitError,
} from "./registro.flow";

describe("cooldownLeft (Reenviar código)", () => {
  it("sin envío no hay espera", () => {
    expect(cooldownLeft(null, 1_000)).toBe(0);
  });

  it.each([
    [0, 60],
    [1, 60],
    [1_000, 59],
    [59_001, 1],
    [59_999, 1],
    [60_000, 0],
    [90_000, 0],
  ])("a los %i ms quedan %i s", (elapsed, left) => {
    expect(cooldownLeft(10_000, 10_000 + elapsed)).toBe(left);
  });

  it("acepta otra duración (Retry-After de la API)", () => {
    expect(cooldownLeft(0, 2_000, 30)).toBe(28);
  });
});

describe("código de 6 dígitos", () => {
  it("deja solo 6 dígitos", () => {
    expect(sanitizeCode(" 12-34 56 78")).toBe("123456");
    expect(sanitizeCode("abc")).toBe("");
  });

  it.each([
    ["123456", true],
    ["12345", false],
    ["1234567", false],
    ["12345a", false],
  ])("%s es código: %s", (value, ok) => {
    expect(isCode(value)).toBe(ok);
  });
});

describe("localUsernameProblem", () => {
  it.each(["nadia_ice", "  Nadia-Ice ", "abc", "a".repeat(20)])("%j es válido", (name) => {
    expect(localUsernameProblem(name)).toBeNull();
  });

  it.each([
    ["ab", "El nombre de usuario debe tener entre 3 y 20 caracteres"],
    ["a".repeat(21), "El nombre de usuario debe tener entre 3 y 20 caracteres"],
    ["nadia ice", "El nombre de usuario solo admite letras, números, _ y -"],
    ["ñandú", "El nombre de usuario solo admite letras, números, _ y -"],
  ])("%j: %s", (name, problem) => {
    expect(localUsernameProblem(name)).toBe(problem);
  });
});

describe("passwordProblem", () => {
  it("cuenta lo que lleva", () => {
    expect(passwordProblem("hielo")).toBe("Mínimo 12 caracteres (llevás 5).");
  });

  it("cuenta un emoji como un carácter", () => {
    expect(passwordProblem("😀".repeat(11))).toBe("Mínimo 12 caracteres (llevás 11).");
  });

  it("rechaza más de 72 bytes", () => {
    expect(passwordProblem("á".repeat(37))).toBe(
      "La contraseña no puede superar los 72 bytes (los acentos y los emojis ocupan más de uno).",
    );
  });

  it("acepta de 12 caracteres a 72 bytes", () => {
    expect(passwordProblem("Clave-larga1")).toBeNull();
    expect(passwordProblem(`A1-${"a".repeat(69)}`)).toBeNull();
  });

  it.each([
    ["clave-larga-1", "una mayúscula"],
    ["Clave-larga-a", "un número"],
    ["ClaveLarga123", "un carácter especial"],
    ["Clave Larga 123", "un carácter especial"],
    ["Cla\u0301veLarga123", "un carácter especial"],
    ["clave-larga-a", "una mayúscula y un número"],
    ["clavelargaaaa", "una mayúscula, un número y un carácter especial"],
  ])("%s: falta %s", (password, falta) => {
    expect(passwordProblem(password)).toBe(`A la contraseña le falta ${falta}.`);
  });
});

describe("passwordRules y passwordStrength (indicador)", () => {
  it("marca cada requisito por separado", () => {
    const cumplidas = (password: string) =>
      passwordRules(password).filter((rule) => rule.ok).map((rule) => rule.id);
    expect(cumplidas("")).toEqual([]);
    expect(cumplidas("Hielo")).toEqual(["mayuscula"]);
    expect(cumplidas("hielo-7")).toEqual(["numero", "especial"]);
    expect(cumplidas("Clave-larga1")).toEqual(["largo", "mayuscula", "numero", "especial"]);
  });

  it.each([
    ["", null],
    ["hielo", "debil"],
    ["clave larguisima sin nada mas", "debil"],
    ["Aaaaaaaaaaa1-", "debil"],
    ["Clave-larga1", "aceptable"],
    ["Clave-larga-de-7-trenes", "fuerte"],
  ])("%j es %s", (password, nivel) => {
    expect(passwordStrength(password)).toBe(nivel);
  });
});

describe("disponibilidad del nombre de usuario", () => {
  it("vacío, inválido o igual al actual no consulta la API", () => {
    expect(initialAvailability("  ")).toEqual({ estado: "vacio" });
    expect(initialAvailability("ab")).toEqual({
      estado: "invalido",
      motivo: "El nombre de usuario debe tener entre 3 y 20 caracteres",
    });
    expect(initialAvailability("Zyper", "zyper")).toEqual({ estado: "actual" });
    expect(initialAvailability("nadia")).toEqual({ estado: "comprobando" });
  });

  it.each([
    [200, { disponible: true }, { estado: "libre" }],
    [
      200,
      { disponible: false, motivo: "Ese nombre de usuario está reservado" },
      { estado: "tomado", motivo: "Ese nombre de usuario está reservado" },
    ],
    [200, { disponible: false }, { estado: "tomado", motivo: "Ese nombre de usuario ya está en uso" }],
    [
      429,
      { message: "Demasiados intentos. Probá de nuevo en unos segundos." },
      { estado: "error", motivo: "Demasiadas consultas. Esperá unos segundos." },
    ],
    [503, undefined, { estado: "error", motivo: "No pudimos comprobar el nombre. Podés continuar igual." }],
    [null, undefined, { estado: "error", motivo: "No pudimos comprobar el nombre. Podés continuar igual." }],
    [200, "texto", { estado: "error", motivo: "No pudimos comprobar el nombre. Podés continuar igual." }],
  ] as const)("con %j %j queda %j", (status, body, expected) => {
    expect(availabilityFromResponse(status, body)).toEqual(expected);
  });
});

describe("registroReducer", () => {
  const datos = registroReducer(
    registroReducer(
      registroReducer(INITIAL_REGISTRO, { type: "campo", campo: "email", valor: "nadia@correo.com" }),
      { type: "campo", campo: "username", valor: "nadia_ice" },
    ),
    { type: "campo", campo: "password", valor: "Una-clave-larga1" },
  );

  it("arranca en el paso 1 sin datos", () => {
    expect(INITIAL_REGISTRO).toEqual({
      paso: 1,
      email: "",
      username: "",
      password: "",
      codigo: "",
      enviadoEn: null,
    });
  });

  it("al enviar pasa al paso 2 y conserva la contraseña solo en el estado", () => {
    const paso2 = registroReducer(datos, { type: "enviado", en: 5_000 });
    expect(paso2).toEqual({ ...datos, paso: 2, codigo: "", enviadoEn: 5_000 });
    expect(paso2.password).toBe("Una-clave-larga1");
  });

  it("el código se limpia al escribirlo y al reenviar", () => {
    const paso2 = registroReducer(datos, { type: "enviado", en: 5_000 });
    const conCodigo = registroReducer(paso2, { type: "campo", campo: "codigo", valor: "12 34 56 9" });
    expect(conCodigo.codigo).toBe("123456");
    expect(registroReducer(conCodigo, { type: "reenviado", en: 70_000 })).toMatchObject({
      codigo: "",
      enviadoEn: 70_000,
      paso: 2,
    });
  });

  it("volver al paso 1 conserva los datos y descarta el código", () => {
    const paso2 = registroReducer(
      registroReducer(datos, { type: "enviado", en: 5_000 }),
      { type: "campo", campo: "codigo", valor: "123" },
    );
    expect(registroReducer(paso2, { type: "volver" })).toEqual({ ...datos, paso: 1, codigo: "", enviadoEn: 5_000 });
  });

  it("canContinue exige email, contraseña válida y un nombre no tomado", () => {
    expect(canContinue(datos, { estado: "libre" })).toBe(true);
    expect(canContinue(datos, { estado: "error", motivo: "x" })).toBe(true);
    expect(canContinue(datos, { estado: "comprobando" })).toBe(true);
    expect(canContinue(datos, { estado: "tomado", motivo: "x" })).toBe(false);
    expect(canContinue(datos, { estado: "invalido", motivo: "x" })).toBe(false);
    expect(canContinue({ ...datos, email: "sin-arroba" }, { estado: "libre" })).toBe(false);
    expect(canContinue({ ...datos, password: "corta" }, { estado: "libre" })).toBe(false);
  });
});

describe("safeNext y postLoginPath", () => {
  it.each(["/admin", "/cuenta", "/characters/1102?x=1"])("%s es un destino propio", (path) => {
    expect(safeNext(path)).toBe(path);
  });

  it.each(["//evil.com", "/\\evil.com", "https://evil.com", "admin", "", null, 3, "/ingresar"])(
    "%j no es un destino válido",
    (value) => {
      expect(safeNext(value)).toBeNull();
    },
  );

  it("con borrado programado va a /cuenta para ofrecer cancelarlo", () => {
    expect(postLoginPath({ next: "/admin", borradoProgramadoPara: "2027-01-12T00:00:00.000Z" })).toBe(
      "/cuenta",
    );
  });

  it("sigue el next propio o va al inicio", () => {
    expect(postLoginPath({ next: "/admin", borradoProgramadoPara: null })).toBe("/admin");
    expect(postLoginPath({ next: "//evil.com", borradoProgramadoPara: null })).toBe("/");
    expect(postLoginPath({ next: null, borradoProgramadoPara: null })).toBe("/");
  });
});

describe("isKeyboardOpen (barra de acción fija)", () => {
  it.each([
    [800, 800, false],
    [800, 700, false],
    [800, 640, true],
    [800, 420, true],
  ])("alto %i y visible %i: teclado abierto %s", (layout, visual, open) => {
    expect(isKeyboardOpen(layout, visual)).toBe(open);
  });
});

describe("usernameSubmitError (nombre en el paso del código)", () => {
  const rechazado = { nombre: "nadia", motivo: "Ese nombre de usuario ya está en uso" };

  it("muestra el motivo de la API solo para el nombre rechazado", () => {
    expect(usernameSubmitError(" Nadia ", false, rechazado)).toBe(rechazado.motivo);
    expect(usernameSubmitError("nadia_2", true, rechazado)).toBeNull();
  });

  it("el problema de formato aparece recién al intentar enviar", () => {
    expect(usernameSubmitError("", false, null)).toBeNull();
    expect(usernameSubmitError("", true, null)).toBe("El nombre de usuario debe tener entre 3 y 20 caracteres");
  });
});
