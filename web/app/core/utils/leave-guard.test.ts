import { describe, expect, it, vi } from "vitest";
import { createLeaveGuard, guardNavigation, pickLeaveCopy, PUBLISH_COPIES, type PendingLeave } from "./leave-guard";

function setup(dirty: boolean) {
  const shown: (PendingLeave | null)[] = [];
  const guard = createLeaveGuard((pending) => shown.push(pending));
  const discard = vi.fn();
  if (dirty) guard.register(discard);
  return { guard, discard, shown, lastPending: () => shown.at(-1) ?? null };
}

/** Cada salida que cubre el aviso, tal como la dispara su pantalla. */
const EXITS: { name: string; link: boolean; trigger: (guard: ReturnType<typeof createLeaveGuard>, go: () => void) => { prevented: boolean } }[] = [
  ...["logo del encabezado", "enlace del encabezado", "navegación móvil", "enlace del menú de la cuenta", "resultado del buscador (clic)"].map(
    (name) => ({
      name,
      link: true,
      trigger: (guard: ReturnType<typeof createLeaveGuard>, go: () => void) => {
        const event = { preventDefault: vi.fn() };
        guardNavigation(guard, event, go);
        return { prevented: event.preventDefault.mock.calls.length > 0 };
      },
    }),
  ),
  {
    // El buscador cierra y pide la salida con Enter / Ctrl+K sin pasar por un enlace.
    name: "resultado del buscador (teclado)",
    link: false,
    trigger: (guard, go) => {
      guard.request(go);
      return { prevented: false };
    },
  },
  {
    name: "Cerrar sesión",
    link: false,
    trigger: (guard, go) => {
      guard.request(go, { keepDraft: true });
      return { prevented: false };
    },
  },
];

describe.each(EXITS)("salida: $name", ({ link, trigger }) => {
  it("sin cambios sin publicar navega al instante y no pregunta", () => {
    const { guard, shown } = setup(false);
    const go = vi.fn();
    const { prevented } = trigger(guard, go);
    expect(prevented).toBe(false);
    expect(shown).toEqual([]);
    // Un enlace sin cambios lo navega Next solo; las demás salidas corren su acción enseguida.
    expect(go).toHaveBeenCalledTimes(link ? 0 : 1);
  });

  it("con cambios espera la confirmación sin correr la acción", () => {
    const { guard, lastPending } = setup(true);
    const go = vi.fn();
    trigger(guard, go);
    expect(go).not.toHaveBeenCalled();
    expect(lastPending()).not.toBeNull();
  });

  it("cancelar conserva el borrador y no corre la acción", () => {
    const { guard, discard, lastPending } = setup(true);
    const go = vi.fn();
    trigger(guard, go);
    guard.cancel();
    expect(go).not.toHaveBeenCalled();
    expect(discard).not.toHaveBeenCalled();
    expect(lastPending()).toBeNull();
    expect(guard.hasUnsaved()).toBe(true);
  });

  it("confirmar corre la acción pedida", () => {
    const { guard, lastPending } = setup(true);
    const go = vi.fn();
    trigger(guard, go);
    guard.confirm();
    expect(go).toHaveBeenCalledTimes(1);
    expect(lastPending()).toBeNull();
  });
});

describe("guardNavigation", () => {
  it("con cambios frena la navegación del enlace", () => {
    const { guard } = setup(true);
    const event = { preventDefault: vi.fn() };
    guardNavigation(guard, event, vi.fn());
    expect(event.preventDefault).toHaveBeenCalledTimes(1);
  });

  it("sin cambios deja navegar al enlace y no toca nada", () => {
    const { guard, shown } = setup(false);
    const event = { preventDefault: vi.fn() };
    const go = vi.fn();
    guardNavigation(guard, event, go);
    expect(event.preventDefault).not.toHaveBeenCalled();
    expect(go).not.toHaveBeenCalled();
    expect(shown).toEqual([]);
  });
});

describe("confirmar", () => {
  it("descarta los borradores, salvo en acciones que pueden fallar (keepDraft)", () => {
    const a = setup(true);
    a.guard.request(vi.fn());
    a.guard.confirm();
    expect(a.discard).toHaveBeenCalledTimes(1);

    const b = setup(true);
    b.guard.request(vi.fn(), { keepDraft: true });
    b.guard.confirm();
    expect(b.discard).not.toHaveBeenCalled();
  });

  it("sin nada pendiente no hace nada", () => {
    const { guard, discard } = setup(true);
    guard.confirm();
    expect(discard).not.toHaveBeenCalled();
  });

  it("al dar de baja el último editor se descarta la confirmación pendiente", () => {
    const shown: (PendingLeave | null)[] = [];
    const guard = createLeaveGuard((pending) => shown.push(pending));
    const unregister = guard.register(vi.fn());
    guard.request(vi.fn());
    unregister();
    expect(shown.at(-1)).toBeNull();
    expect(guard.hasUnsaved()).toBe(false);
  });
});

describe("pickLeaveCopy: el texto del aviso de salida", () => {
  const SAVE = {
    leave: { title: "¿Salir sin guardar?", description: "Los cambios se pierden.", confirmLabel: "Salir sin guardar", cancelLabel: "Seguir editando" },
    busy: { title: "¿Salir mientras se guarda?", description: "Se está guardando.", confirmLabel: "Salir igual", cancelLabel: "Seguir editando" },
  };

  it("el panel de administración sigue diciendo publicar", () => {
    expect(pickLeaveCopy({ pending: null, busy: false, copies: PUBLISH_COPIES })).toEqual({
      title: "¿Salir sin publicar?",
      description: "Los cambios de esta pantalla se pierden.",
      confirmLabel: "Salir sin publicar",
      cancelLabel: "Seguir editando",
    });
    expect(pickLeaveCopy({ pending: null, busy: true, copies: PUBLISH_COPIES })).toEqual({
      title: "¿Salir mientras se publica?",
      description: "Se está publicando. Si salís ahora, puede que se guarde o no.",
      confirmLabel: "Salir igual",
      cancelLabel: "Seguir editando",
    });
  });

  it("el editor de personajes dice guardar, no publicar", () => {
    const leave = pickLeaveCopy({ pending: null, busy: false, copies: SAVE });
    expect(leave.title).toBe("¿Salir sin guardar?");
    expect(JSON.stringify(leave)).not.toContain("publica");
    const busy = pickLeaveCopy({ pending: null, busy: true, copies: SAVE });
    expect(busy.description).toBe("Se está guardando.");
  });

  it("una salida con título propio y sin descripción (cerrar sesión) usa lo que se pierde según la pantalla (JD-A-004)", () => {
    const logout = { title: "¿Cerrar sesión?", confirmLabel: "Cerrar sesión", cancelLabel: "Cancelar" };
    const pending = { action: () => undefined, copy: logout, keepDraft: true };
    const editor = pickLeaveCopy({ pending, busy: false, copies: { ...SAVE, lost: "Vas a perder los cambios sin guardar." } });
    expect(editor).toEqual({ ...logout, description: "Vas a perder los cambios sin guardar." });
    expect(JSON.stringify(editor)).not.toContain("publica");
    expect(pickLeaveCopy({ pending, busy: false, copies: PUBLISH_COPIES })).toEqual({
      ...logout,
      description: "Vas a perder los cambios sin publicar.",
    });
    // Sin `lost`, la descripción de salir de esa pantalla.
    expect(pickLeaveCopy({ pending, busy: false, copies: SAVE }).description).toBe("Los cambios se pierden.");
    expect(pickLeaveCopy({ pending, busy: true, copies: SAVE }).description).toBe("Se está guardando.");
  });

  it("una salida con texto propio manda en el título, pero mientras se envía el aviso no promete que se pierde", () => {
    const own = { title: "Otro", description: "Otra", confirmLabel: "Sí", cancelLabel: "No" };
    expect(pickLeaveCopy({ pending: { action: () => undefined, copy: own }, busy: false, copies: SAVE })).toEqual(own);
    const busy = pickLeaveCopy({ pending: { action: () => undefined, copy: own }, busy: true, copies: SAVE });
    expect(busy.title).toBe("Otro");
    expect(busy.description).toBe("Se está guardando.");
  });
});
