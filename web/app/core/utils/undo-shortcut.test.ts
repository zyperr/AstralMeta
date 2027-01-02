import { describe, expect, it } from "vitest";
import { historyShortcut } from "./undo-shortcut";

const base = { key: "z", ctrlKey: true, metaKey: false, shiftKey: false, altKey: false };
const free = { editableTarget: false, dialogOpen: false };

describe("historyShortcut", () => {
  it("Ctrl+Z y Cmd+Z deshacen", () => {
    expect(historyShortcut(base, free)).toBe("undo");
    expect(historyShortcut({ ...base, ctrlKey: false, metaKey: true }, free)).toBe("undo");
    expect(historyShortcut({ ...base, key: "Z" }, free)).toBe("undo");
  });

  it("Ctrl+Shift+Z y Cmd+Shift+Z rehacen", () => {
    expect(historyShortcut({ ...base, shiftKey: true }, free)).toBe("redo");
    expect(historyShortcut({ ...base, key: "Z", shiftKey: true }, free)).toBe("redo");
    expect(historyShortcut({ ...base, ctrlKey: false, metaKey: true, shiftKey: true }, free)).toBe("redo");
  });

  it("Ctrl+Y rehace, pero Cmd+Y no y con Shift tampoco", () => {
    expect(historyShortcut({ ...base, key: "y" }, free)).toBe("redo");
    expect(historyShortcut({ ...base, key: "Y" }, free)).toBe("redo");
    expect(historyShortcut({ ...base, key: "y", ctrlKey: false, metaKey: true }, free)).toBeNull();
    expect(historyShortcut({ ...base, key: "y", shiftKey: true }, free)).toBeNull();
  });

  it("sin Ctrl ni Cmd, o con Alt, no se toma", () => {
    expect(historyShortcut({ ...base, ctrlKey: false }, free)).toBeNull();
    expect(historyShortcut({ ...base, altKey: true }, free)).toBeNull();
    expect(historyShortcut({ ...base, key: "y", altKey: true }, free)).toBeNull();
  });

  it("otra tecla no se toma", () => {
    expect(historyShortcut({ ...base, key: "x" }, free)).toBeNull();
    expect(historyShortcut({ ...base, key: "Control" }, free)).toBeNull();
  });

  it("en un campo de texto se deja el deshacer y rehacer del propio campo", () => {
    const typing = { editableTarget: true, dialogOpen: false };
    expect(historyShortcut(base, typing)).toBeNull();
    expect(historyShortcut({ ...base, shiftKey: true }, typing)).toBeNull();
    expect(historyShortcut({ ...base, key: "y" }, typing)).toBeNull();
  });

  it("con un diálogo abierto no se toma", () => {
    const open = { editableTarget: false, dialogOpen: true };
    expect(historyShortcut(base, open)).toBeNull();
    expect(historyShortcut({ ...base, key: "y" }, open)).toBeNull();
  });
});
