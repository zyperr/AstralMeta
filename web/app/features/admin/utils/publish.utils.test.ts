import { describe, expect, it } from "vitest";
import {
  clearStep,
  hasChanges,
  isSameDraft,
  normalizePatch,
  patchError,
  planPublish,
  publishNotice,
  publishState,
  settleDraft,
} from "./publish.utils";

const MISSING = "Indica el parche antes de publicar, por ejemplo 3.8.";
const FORMAT = "El parche debe tener el formato 3.8.";

describe("normalizePatch", () => {
  it("recorta y acepta la coma decimal", () => {
    expect(normalizePatch(" 3,8 \n")).toBe("3.8");
    expect(normalizePatch("3.10")).toBe("3.10");
  });
});

describe("patchError", () => {
  it("pide el parche si hay contenido y falta", () => {
    expect(patchError("", false)).toBe(MISSING);
    expect(patchError("   ", false)).toBe(MISSING);
  });

  it.each(["3", "v3.8", "3.8.1", "3.", ".8", "12345.67890"])("rechaza %j", (patch) => {
    expect(patchError(patch, false)).toBe(FORMAT);
  });

  it.each(["3.8", "3,8", " 3.10 ", "1234.56789"])("acepta %j", (patch) => {
    expect(patchError(patch, false)).toBeNull();
  });

  it("no exige parche al vaciar el contenido", () => {
    expect(patchError("", true)).toBeNull();
    expect(patchError("abc", true)).toBeNull();
  });
});

describe("hasChanges", () => {
  const empty = { patch: "", ids: [] as number[] };
  const filled = { patch: "3.8", ids: [1] };

  it("ignora el parche si lo publicado y el borrador están vacíos", () => {
    const draft = { ...empty, patch: "3.8" };
    expect(hasChanges({ draft, published: empty, draftEmpty: true, publishedEmpty: true })).toBe(false);
  });

  it("cuenta el parche si hay contenido publicado", () => {
    const draft = { ...filled, patch: "3.9" };
    expect(hasChanges({ draft, published: filled, draftEmpty: false, publishedEmpty: false })).toBe(true);
  });

  it("cuenta el contenido nuevo y el vaciado", () => {
    expect(hasChanges({ draft: filled, published: empty, draftEmpty: false, publishedEmpty: true })).toBe(true);
    expect(hasChanges({ draft: empty, published: filled, draftEmpty: true, publishedEmpty: false })).toBe(true);
  });

  it("no marca cambios si nada cambió", () => {
    expect(hasChanges({ draft: filled, published: filled, draftEmpty: false, publishedEmpty: false })).toBe(false);
  });
});

describe("publishState", () => {
  it("prioriza los cambios sobre lo publicado", () => {
    expect(publishState({ dirty: true, isEmpty: true })).toBe("Cambios sin publicar");
    expect(publishState({ dirty: true, isEmpty: false })).toBe("Cambios sin publicar");
  });

  it("sin cambios distingue lo vacío de lo publicado", () => {
    expect(publishState({ dirty: false, isEmpty: true })).toBe("Sin publicar");
    expect(publishState({ dirty: false, isEmpty: false })).toBe("Todo publicado");
  });
});

describe("publishNotice", () => {
  it("confirma la publicación y el borrado", () => {
    const published = { status: "published", version: "v2" } as const;
    expect(publishNotice(published, false)).toEqual({
      tone: "ok",
      text: "Publicado. Ya se ve en la web.",
    });
    expect(publishNotice(published, true)).toEqual({
      tone: "ok",
      text: "Borrado. Ya no se ve en la web.",
    });
  });

  it("con la sesión vencida ofrece iniciar sesión", () => {
    expect(publishNotice({ status: "expired" }, false)).toEqual({
      tone: "error",
      text: "Tu sesión venció. Tus cambios siguen aquí: inicia sesión en otra pestaña y vuelve a publicar.",
      action: "login",
    });
  });

  it("explica la falta de permisos", () => {
    expect(publishNotice({ status: "forbidden" }, false)).toEqual({
      tone: "error",
      text: "Tu cuenta ya no tiene permisos de administrador. No se publicó nada; tus cambios siguen aquí.",
    });
  });

  it("ante un conflicto ofrece cargar la versión nueva", () => {
    expect(publishNotice({ status: "conflict" }, false)).toEqual({
      tone: "error",
      text: "Este contenido cambió desde que lo abriste. No se publicó nada para no pisar esa versión.",
      action: "reload",
    });
  });

  it("une los mensajes de la API como oraciones", () => {
    const result = { status: "invalid", messages: [" El parche no es válido ", "Hay un cono repetido.", ""] } as const;
    expect(publishNotice({ ...result, messages: [...result.messages] }, false)).toEqual({
      tone: "error",
      text: "El parche no es válido. Hay un cono repetido.",
    });
  });

  it("no deja el aviso vacío si la API no manda mensajes", () => {
    expect(publishNotice({ status: "invalid", messages: [] }, false).text).toBe(
      "No se pudo publicar porque el servicio rechazó los datos. Tus cambios siguen aquí.",
    );
  });

  it("distingue el servicio caído de la falta de respuesta", () => {
    expect(publishNotice({ status: "unavailable" }, false).text).toBe(
      "El servicio no está disponible. Tus cambios siguen aquí: inténtalo de nuevo en unos minutos.",
    );
    expect(publishNotice({ status: "uncertain" }, false).text).toBe(
      "No recibimos respuesta del servicio y no sabemos si se publicó. Tus cambios siguen aquí: vuelve a publicar para comprobarlo.",
    );
  });
});

describe("isSameDraft", () => {
  it("ignora el orden de las claves", () => {
    expect(isSameDraft({ patch: "3.8", a: { x: 1, y: 2 } }, { a: { y: 2, x: 1 }, patch: "3.8" })).toBe(true);
  });

  it("distingue el orden de las listas", () => {
    expect(isSameDraft({ ids: [1, 2] }, { ids: [2, 1] })).toBe(false);
  });
});

describe("settleDraft", () => {
  const clean = (d: { patch: string }) => ({ patch: normalizePatch(d.patch) });

  it("adopta lo enviado si no se escribió nada más", () => {
    const sent = { patch: "3.8" };
    expect(settleDraft({ patch: " 3,8 " }, sent, clean)).toBe(sent);
  });

  it("conserva lo escrito mientras se publicaba", () => {
    const current = { patch: "3.9" };
    expect(settleDraft(current, { patch: "3.8" }, clean)).toBe(current);
  });
});

describe("planPublish", () => {
  const base = {
    dirty: true,
    validationError: null,
    patch: "3.8",
    isEmpty: false,
    publishedEmpty: false,
  };

  it("sin cambios no hace nada, aunque haya errores", () => {
    expect(planPublish({ ...base, dirty: false, patch: "", validationError: "x" })).toEqual({ step: "skip" });
  });

  it("el error del editor va antes que el del parche", () => {
    expect(planPublish({ ...base, patch: "", validationError: "Hay pros repetidos." })).toEqual({
      step: "error",
      field: "editor",
      text: "Hay pros repetidos.",
    });
  });

  it("señala el parche inválido", () => {
    expect(planPublish({ ...base, patch: "3" })).toEqual({ step: "error", field: "patch", text: FORMAT });
  });

  it("pide confirmar al vaciar algo publicado", () => {
    expect(planPublish({ ...base, patch: "", isEmpty: true })).toEqual({ step: "confirm-clear" });
  });

  it("publica sin confirmar si ya estaba vacío", () => {
    expect(planPublish({ ...base, isEmpty: true, publishedEmpty: true })).toEqual({ step: "send" });
  });

  it("publica un cambio válido", () => {
    expect(planPublish(base)).toEqual({ step: "send" });
  });
});

describe("clearStep", () => {
  it("vacía directo si no hay cambios sin publicar", () => {
    expect(clearStep({ dirty: false, isEmpty: false, publishedEmpty: false })).toBe("clear");
  });

  it("pide confirmar si se perderían cambios sin publicar", () => {
    expect(clearStep({ dirty: true, isEmpty: false, publishedEmpty: false })).toBe("confirm");
  });

  it("no se ofrece si ya está vacío o si nunca se publicó (para eso está Descartar)", () => {
    expect(clearStep({ dirty: true, isEmpty: true, publishedEmpty: false })).toBe("none");
    expect(clearStep({ dirty: true, isEmpty: false, publishedEmpty: true })).toBe("none");
  });
});
