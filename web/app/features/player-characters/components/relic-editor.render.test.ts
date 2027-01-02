import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { DraftRelic, RecommendedRelics, RelicCatalog } from "../interfaces/character-editor.interface";
import { AFFIXES_API, RELICS_API, SETS_API } from "../utils/__fixtures__/relic-catalog";
import { toRelicCatalog } from "../utils/relic-catalog.adapter";
import { toRelicView } from "../utils/relic-rules";
import { CopyList, MainList, RelicEditor, SetList, SubPicker, type CopySource } from "./RelicEditor";

const html = (element: ReactElement) => renderToStaticMarkup(element);
const CATALOG: RelicCatalog = toRelicCatalog(RELICS_API, SETS_API, AFFIXES_API)!;
const REC: RecommendedRelics = {
  cavern: { setId: 108, name: "Genio de las estrellas relucientes", priority: "S" },
  planar: { setId: 309, name: "Arena rutilante", priority: "S" },
  mainStats: { BODY: ["CriticalDamageBase"] },
};
const body = (over: Partial<DraftRelic> = {}): DraftRelic => ({ slot: "BODY", id: 61083, level: 15, main: 5, subs: [], ...over });
const dispatch = vi.fn();
const editor = (relic: DraftRelic | undefined, over: Partial<Parameters<typeof RelicEditor>[0]> = {}) =>
  html(
    createElement(RelicEditor, {
      slot: "BODY",
      relic,
      view: relic ? toRelicView(CATALOG, relic, undefined) : undefined,
      catalog: CATALOG,
      recommended: REC,
      trim: undefined,
      sources: [],
      dispatch,
      ...over,
    }),
  );

describe("reliquia: ranura vacía", () => {
  const out = editor(undefined, {
    sources: [{ characterId: 1101, name: "Bronya", icon: null, relic: toRelicView(CATALOG, body(), undefined), draft: body() }],
  });

  it("ofrece la recomendada, copiar de otro personaje y la lista de sets de esa ranura", () => {
    expect(out).toContain("Esta ranura está vacía");
    expect(out).toContain("Usar la recomendada: Genio de las estrellas relucientes");
    expect(out).toContain("Copiar de otro personaje");
    expect(out).toContain("Elegí el set");
    expect(out).toContain("Transeúnte de la nube pasajera");
    // El planar no va en el torso.
    expect(out).not.toContain("Arena rutilante");
  });

  it("sin pieza no hay controles de rareza ni substats", () => {
    expect(out).not.toContain("Rareza");
    expect(out).not.toContain("Substats");
  });
});

describe("reliquia: pieza cargada (Diseño T10, fila Reliquia)", () => {
  const subs = [
    { affixId: 8, count: 3, steps: 2 },
    { affixId: 7, count: 2, steps: 0 },
  ];
  const out = editor(body({ subs }));

  it("set, pieza, rareza (de 2 a 5 según el set), nivel con el tope y principal con su valor", () => {
    expect(out).toContain("Genio de las estrellas relucientes");
    expect(out).toContain("Traje del genio");
    expect(out).toContain('aria-label="Rareza"');
    for (const r of [5, 4, 3, 2]) expect(out).toContain(`aria-label="${r} estrellas"`);
    expect(out).toContain('aria-label="Nivel de la pieza, de 0 a 15"');
    expect(out).toContain("Daño CRIT");
    expect(out).toContain("64,8\u00a0%");
  });

  it("mejoras: 'Mejoras 3 de 5' y cuántas faltan, sin bloquear (L24, L26)", () => {
    expect(out).toContain("Mejoras 3 de 5");
    expect(out).toContain("Te faltan 2 substats y 2 mejoras por cargar");
    expect(out).toContain("4 si la pieza empezó con 3 substats");
    // Una de 4 estrellas empieza con 3 o con 2.
    expect(editor(body({ id: 51083, level: 12 }))).toContain("Mejoras 0 de 3");
    expect(editor(body({ id: 51083, level: 12 }))).toContain("2 si la pieza empezó con 2 substats");
  });

  it("cada substat: el stat, su valor entre - y + de 48 px y 'Mejoras' de 0 a 5", () => {
    expect(out).toContain('aria-label="Bajar Prob. CRIT al valor posible anterior"');
    expect(out).toContain('aria-label="Subir Prob. CRIT al valor posible siguiente"');
    expect(out).toContain("8,4\u00a0%");
    expect(out).toContain('aria-label="Mejoras de Prob. CRIT"');
    for (const n of [0, 1, 2, 3, 4, 5]) expect(out).toContain(`aria-label="${n} ${n === 1 ? "mejora" : "mejoras"} de Prob. CRIT"`);
    expect(out).toContain("size-12");
  });

  it("- y + no abren el menú del navegador ni seleccionan texto, con el ícono sin recibir el toque (L53)", () => {
    const steps = out.match(/<button[^>]*aria-label="(?:Bajar|Subir) Prob\. CRIT[^>]*>/g)!;
    expect(steps).toHaveLength(2);
    for (const button of steps) {
      expect(button).toContain("select-none");
      expect(button).toContain("[-webkit-touch-callout:none]");
      expect(button).toContain("touch-manipulation");
    }
    expect(out).toMatch(/aria-label="Subir Prob\. CRIT[^>]*><span[^>]*pointer-events-none[^>]*><svg/);
  });

  it("el valor es un spinbutton con teclado: Re Pág / Av Pág saltan una mejora y las flechas un valor (L50)", () => {
    expect(out).toContain('role="spinbutton"');
    expect(out).toContain('tabindex="0"');
    expect(out).toContain('aria-valuetext="8,4\u00a0%"');
    // La posición sigue el orden de - y + (L53): valor 0 = 1 aparición sin pasos, y sube con cada +.
    expect(out).toMatch(/aria-valuenow="\d+" aria-valuemin="0" aria-valuemax="\d+"/);
    expect(out).toContain('aria-label="Valor de Prob. CRIT"');
    expect(out).toContain("Mantené apretado - o + para repetir");
    expect(out).toContain("Av Pág");
  });

  it("'Mejoras' respeta el tope de la pieza: las opciones que lo pasarían quedan aria-disabled, las demás no", () => {
    // Quedan 2 mejoras por cargar: al primer substat (2 mejoras) le caben hasta 4.
    expect(out).toMatch(/<button[^>]*aria-disabled="true"[^>]*aria-label="5 mejoras de Prob. CRIT"|<button[^>]*aria-label="5 mejoras de Prob. CRIT"[^>]*aria-disabled="true"/);
    expect(out).not.toMatch(/<button[^>]*aria-disabled="true"[^>]*aria-label="4 mejoras de Prob. CRIT"|<button[^>]*aria-label="4 mejoras de Prob. CRIT"[^>]*aria-disabled="true"/);
  });

  it("+ en el tope queda aria-disabled (conserva el foco), dice por qué y apunta a ese texto; - sigue activo", () => {
    const capped = [
      { affixId: 8, count: 3, steps: 6 },
      { affixId: 7, count: 2, steps: 0 },
      { affixId: 1, count: 2, steps: 0 },
      { affixId: 2, count: 2, steps: 0 },
    ];
    const html5 = editor(body({ subs: capped }));
    const plus = /<button[^>]*aria-label="Subir Prob\. CRIT al valor posible siguiente"[^>]*>/.exec(html5)![0];
    expect(plus).toContain('aria-disabled="true"');
    expect(plus).not.toMatch(/\sdisabled(=|\s|>)/);
    const id = /aria-describedby="([^"]+)"/.exec(plus)![1];
    expect(html5).toMatch(new RegExp(`id="${id}"[^>]*>[^<]*Llegaste al tope: a \\+15 caben 5 mejoras`));
    const minus = /<button[^>]*aria-label="Bajar Prob\. CRIT al valor posible anterior"[^>]*>/.exec(html5)![0];
    expect(minus).not.toContain('aria-disabled="true"');
    // Dentro de la misma cantidad, + sigue disponible aunque no haya margen.
    const mid = editor(body({ subs: capped.map((s, i) => (i === 0 ? { ...s, steps: 2 } : s)) }));
    expect(/<button[^>]*aria-label="Subir Prob\. CRIT al valor posible siguiente"[^>]*>/.exec(mid)![0]).not.toContain('aria-disabled="true"');
  });

  it("una pieza ya pasada del tope muestra el error y - se puede usar siempre", () => {
    const over = [
      { affixId: 8, count: 4, steps: 0 },
      { affixId: 7, count: 4, steps: 0 },
    ];
    const html5 = editor(body({ subs: over }));
    expect(html5).toContain("Sobra 1 mejora: a +15 caben 5.");
    expect(/<button[^>]*aria-label="Bajar Prob\. CRIT al valor posible anterior"[^>]*>/.exec(html5)![0]).not.toContain('aria-disabled="true"');
  });

  it("los lugares libres dicen 'Elegí un substat' hasta 4", () => {
    expect(out.match(/Elegí un substat/g)).toHaveLength(2);
  });

  it("copiar, restaurar la recomendada y quitar la pieza", () => {
    expect(out).toContain("Copiar de otro personaje");
    expect(out).toContain("Quitar pieza");
    // Es la recomendada salvo por los substats: restaurar la dejaría sin ellos, así que se ofrece.
    expect(out).toContain("Restaurar recomendada");
    expect(editor(body())).not.toContain("Restaurar recomendada");
  });

  it("todas las mejoras cargadas, o de más", () => {
    const full = [
      { affixId: 8, count: 3, steps: 0 },
      { affixId: 7, count: 2, steps: 0 },
      { affixId: 1, count: 2, steps: 0 },
      { affixId: 2, count: 2, steps: 0 },
    ];
    expect(editor(body({ subs: full }))).toContain("Llegaste al tope: a +15 caben 5 mejoras.");
    const over = full.map((s, i) => (i === 0 ? { ...s, count: 4 } : s));
    expect(editor(body({ subs: over }))).toContain("Sobra 1 mejora: a +15 caben 5.");
  });

  it("el aviso de la rareza va debajo del nivel, en un lugar de alto fijo, y no mueve los controles (L11)", () => {
    const trimmed = editor(body({ id: 51083, level: 12 }), { trim: { rarity: 4, level: { from: 15, to: 12 }, subs: 0, upgrades: 1, main: false } });
    expect(trimmed).toContain("Al pasar a 4 estrellas: el nivel bajó de +15 a +12 y se quitó 1 mejora.");
    expect(trimmed.indexOf("Nivel de la pieza")).toBeLessThan(trimmed.indexOf("Al pasar a 4 estrellas"));
    expect(trimmed).toContain("min-h-[5.5rem]");
    expect(editor(body())).toContain("Cambiar la rareza conserva los substats");
  });

  it("una pieza que AstralMeta no tiene: lo dice, sin inventar, y deja cambiar el set o quitarla", () => {
    const unknown = editor(body({ id: 1 }));
    expect(unknown).toContain("todavía no tiene esta pieza (id 1)");
    expect(unknown).toContain("Elegir otro set");
    expect(unknown).toContain("Quitar pieza");
    expect(unknown).not.toContain('aria-label="Rareza"');
  });
});

describe("reliquia: listas", () => {
  it("sets: los de esa ranura con su pieza, el recomendado marcado y el actual presionado", () => {
    const out = html(createElement(SetList, { slot: "BODY", catalog: CATALOG, current: 108, recommendedId: 108, onPick: vi.fn() }));
    expect(out).toContain("Genio de las estrellas relucientes");
    expect(out).toContain("Recomendado");
    expect(out).toMatch(/aria-pressed="true"[^>]*>[\s\S]*Genio/);
    expect(out).toContain("Reliquias de caverna");
    const planar = html(createElement(SetList, { slot: "NECK", catalog: CATALOG, current: null, recommendedId: null, onPick: vi.fn() }));
    expect(planar).toContain("Arena rutilante");
    expect(planar).toContain("Ornamentos planares");
    expect(planar).not.toContain("Genio");
  });

  it("principal: solo los de esa pieza, con su valor al nivel actual", () => {
    const out = html(createElement(MainList, { catalog: CATALOG, relic: body(), recommended: ["CriticalDamageBase"], onPick: vi.fn() }));
    expect(out.match(/<li/g)).toHaveLength(7);
    expect(out).toContain("Prob. CRIT");
    expect(out).toContain("Recomendado");
    expect(out).toContain("El valor es el de +15.");
  });

  it("substat: sin el principal ni los ya usados; quitar si ya había uno", () => {
    const relic = body({ main: 4, subs: [{ affixId: 7, count: 1, steps: 0 }] });
    const out = html(createElement(SubPicker, { catalog: CATALOG, relic, index: 1, onPick: vi.fn(), onRemove: vi.fn() }));
    expect(out).not.toContain(">Prob. CRIT<");
    expect(out).not.toContain(">VEL<");
    expect(out).toContain("Daño CRIT");
    expect(out).not.toContain("Quitar este substat");
    expect(html(createElement(SubPicker, { catalog: CATALOG, relic, index: 0, onPick: vi.fn(), onRemove: vi.fn() }))).toContain("Quitar este substat");
  });

  it("copiar: piezas de esa ranura de otros personajes; una sin datos no se puede copiar (R41)", () => {
    const source = (id: number): CopySource => ({
      characterId: 1101,
      name: "Bronya",
      icon: null,
      relic: toRelicView(CATALOG, body({ id }), undefined),
      draft: body({ id }),
    });
    const out = html(createElement(CopyList, { slot: "BODY", catalog: CATALOG, sources: [source(61083)], onPick: vi.fn() }));
    expect(out).toContain("Bronya");
    expect(out).toContain("la copia queda independiente");
    expect(out).toContain("Daño CRIT · +15 · sin substats");
    const unknown = html(createElement(CopyList, { slot: "BODY", catalog: CATALOG, sources: [source(1)], onPick: vi.fn() }));
    expect(unknown).toContain("aria-disabled=\"true\"");
    expect(unknown).toContain("no se puede copiar");
    expect(html(createElement(CopyList, { slot: "BODY", catalog: CATALOG, sources: [], onPick: vi.fn() }))).toContain("Ninguno de tus otros personajes guardados tiene una pieza en Torso.");
  });
});
