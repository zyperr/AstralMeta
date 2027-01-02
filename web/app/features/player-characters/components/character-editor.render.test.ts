import { type ComponentProps, createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// Solo interesa el HTML del servidor: las acciones no se ejecutan y el router no existe.
vi.mock("../actions/save-character.action", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/mis-personajes/1102/editar",
}));

import { UnsavedChangesProvider } from "../../../core/components/UnsavedChanges";
import type { CharacterDraft, EditorCatalog, EditorCone, EditorTrace, RecommendedRelics } from "../interfaces/character-editor.interface";
import { characterApi, relicApi } from "../utils/__fixtures__/player-characters";
import { AFFIXES_API, RELICS_API, SETS_API } from "../utils/__fixtures__/relic-catalog";
import { toRelicCatalog } from "../utils/relic-catalog.adapter";
import { initialDraft, toDraft } from "../utils/character-draft";
import { toPlayerCharacter } from "../utils/player-character.adapter";
import { CharacterEditor } from "./CharacterEditor";
import { CharacterPicker } from "./CharacterPicker";
import { ConeEditor, EidolonEditor, LevelPanel, TraceEditor, TrimNote } from "./EditorPanels";
import { LevelField } from "./LevelField";
import { SaveBar, SheetNotices } from "./SaveBar";
import { CopySetConfirm, CopySetPanel, type SetSource } from "./RelicSetCopy";

const html = (element: ReactElement) => renderToStaticMarkup(element);
const inProvider = (element: ReactElement) => html(createElement(UnsavedChangesProvider, null, element));

const trace = (id: number, anchor: number, over: Partial<EditorTrace> = {}): EditorTrace => ({
  id,
  anchor,
  preIds: [],
  maxLevel: 1,
  name: null,
  desc: null,
  params: [],
  icon: null,
  requiredPromotion: 0,
  properties: [],
  levels: [{ level: 0, promotion: 0 }],
  ...over,
});

const TRACES: EditorTrace[] = [
  trace(1102001, 1, { maxLevel: 6, levels: [0, 2, 3, 4, 5, 6].map((promotion) => ({ level: 0, promotion })) }),
  trace(1102101, 6, { name: "Sombra nocturna", requiredPromotion: 2, levels: [{ level: 0, promotion: 2 }] }),
  trace(1102202, 10, { preIds: [1102101], name: "Bonificación de Daño CRIT", requiredPromotion: 2, levels: [{ level: 0, promotion: 2 }] }),
  trace(11102001, 1, { maxLevel: 6 }),
  trace(11102101, 6, { name: "Sombra nocturna", requiredPromotion: 2, levels: [{ level: 0, promotion: 2 }] }),
];

const catalog = (over: Partial<EditorCatalog> = {}): EditorCatalog => ({
  character: {
    id: 1102,
    name: "Seele",
    path: "hunt",
    apiPath: "Rogue",
    element: "quantum",
    rarity: 5,
    icon: null,
    portrait: null,
    altIcon: null,
    altPortrait: null,
    isTrailblazer: false,
  },
  traces: TRACES,
  eidolons: [{ rank: 1, name: "Cortina de sangre", desc: "x", params: [], icon: null }],
  recommendedCones: [{ id: 23001, priority: "S", position: 1 }],
  recommendedRelics: NO_REC,
  ...over,
});
const NO_REC: RecommendedRelics = { cavern: null, planar: null, mainStats: {} };
const RELICS = toRelicCatalog(RELICS_API, SETS_API, AFFIXES_API)!;
const REC: RecommendedRelics = {
  cavern: { setId: 108, name: "Genio de las estrellas relucientes", priority: "S" },
  planar: { setId: 309, name: "Arena rutilante", priority: "A" },
  mainStats: { BODY: ["CriticalDamageBase"], NECK: ["QuantumAddedRatio"], OBJECT: ["AttackAddedRatio"] },
};
const CONES: EditorCone[] = [
  { id: 23001, name: "En la noche", rarity: 5, icon: null },
  { id: 21001, name: "Solo uno", rarity: 4, icon: null },
];
const stored = (over: Record<string, unknown> = {}) => toPlayerCharacter(characterApi(over))!;
const editor = (props: Partial<Parameters<typeof CharacterEditor>[0]> = {}) =>
  inProvider(createElement(CharacterEditor, { catalog: catalog(), cones: CONES, relicCatalog: RELICS, stored: null, savedCharacters: [], ...props }));

describe("editor: personaje nuevo (R27, R37, R40)", () => {
  const out = editor();

  it("el nombre en un solo h1, agregar, el nivel a 80 y las diez ranuras con su nombre accesible", () => {
    expect(out.match(/<h1/g)).toHaveLength(1);
    expect(out).toContain("Seele");
    expect(out).toContain("Agregar personaje");
    expect(out).toContain("Nv 80");
    expect(out).toContain("Asc. 6");
    // Las diez ranuras y el botón de "Copiar el set de otro personaje" (S5).
    expect(out.match(/aria-haspopup="dialog"/g)).toHaveLength(11);
    expect(out).toContain('aria-label="Nivel: nivel 80, ascensión 6"');
    expect(out).toContain('aria-label="Eidolones: sin Eidolones"');
    expect(out).toContain('aria-label="Trazas: 2 trazas activas"');
  });

  it("empieza con el cono recomendado; las reliquias vacías dicen Vacía", () => {
    expect(out).toContain('aria-label="Cono de luz: En la noche, nivel 80, S1"');
    expect(out).toContain('aria-label="Cabeza: vacía. Vacía"');
    expect(out).toContain('aria-label="Cono de luz: En la noche, nivel 80, S1"');
    expect(out).not.toContain("todavía no tiene build recomendada");
  });

  it("sin sets recomendados no insinúa que los hay y lo dice; las reliquias ya se editan", () => {
    expect(out).toContain("todavía no tiene sets recomendados en AstralMeta, así que empieza sin reliquias");
    expect(out).not.toContain("Empezás con la build recomendada");
    expect(out).not.toContain("no se pueden editar");
    expect(out).not.toContain("solo se ven");
  });

  it("la barra de guardado: sin cambios todavía, 'Guardar personaje' activo y sin aviso de Enka", () => {
    expect(out).toContain("Guardar personaje");
    expect(out).toContain("Nada guardado todavía");
    expect(out).not.toContain("viene de Enka");
    expect(out).not.toMatch(/aria-disabled="true"[^>]*>(?:<svg.*?<\/svg>)?Guardar personaje/);
  });

  it("el texto no usa tuteo ni 'publicar' (el aviso de salida del editor dice guardar)", () => {
    // El diálogo de salida cerrado es del proveedor; su texto "guardar" se prueba en leave-guard.test.ts.
    expect(out.replace(/<dialog[\s\S]*?<\/dialog>/g, "")).not.toMatch(/publica/i);
    expect(out).not.toMatch(/\bTienes\b|\bElige\b|\bToca\b/);
  });
});

describe("editor: personaje nuevo con build recomendada (L37, L48)", () => {
  const out = editor({ catalog: catalog({ recommendedRelics: REC }) });

  it("arranca con las piezas recomendadas en su ranura: rareza 5, +15 y el principal recomendado", () => {
    expect(out).toContain('aria-label="Cabeza: Lentes del genio, +15"');
    expect(out).toContain('aria-label="Torso: Traje del genio, +15"');
    // Sin principal recomendado para los pies (y con varios posibles), no se inventa: queda vacía.
    expect(out).toContain('aria-label="Pies: vacía. Vacía"');
    expect(out).toContain('aria-label="Esfera planar: Esfera de la arena, +15"');
    expect(out).toContain('aria-label="Cuerda de enlace: Cuerda de la arena, +15"');
  });

  it("dice qué build usó y qué opción tomó, y que los substats quedan vacíos", () => {
    expect(out).toContain("Empezás con la build recomendada de AstralMeta: el cono En la noche (prioridad S), el set Genio de las estrellas relucientes (prioridad S) y el ornamento Arena rutilante (prioridad A).");
    expect(out).toContain("Si hay varias opciones, tomamos la de mayor prioridad y la primera de su lista.");
    expect(out).toContain("Pies queda vacía: no tiene stat principal recomendado.");
    expect(out).toContain("Los substats quedan vacíos: cargá los tuyos.");
    expect(out).not.toContain("todavía no tiene build recomendada");
  });

  it("las piezas recomendadas no están incompletas por error: sin problemas que frenen el guardado", () => {
    expect(out).not.toContain("No se puede guardar todavía");
  });
});

describe("editor: cono recomendado de prioridad A o B (L50)", () => {
  it("toma el mejor que haya entre los de su vía y el aviso dice qué prioridad tomó", () => {
    const out = editor({
      catalog: catalog({ recommendedCones: [{ id: 99999, priority: "S", position: 1 }, { id: 21001, priority: "A", position: 1 }, { id: 23001, priority: "B", position: 1 }], recommendedRelics: REC }),
    });
    expect(out).toContain('aria-label="Cono de luz: Solo uno, nivel 80, S1"');
    expect(out).toContain("el cono Solo uno (prioridad A)");
    expect(out).not.toContain("todavía no tiene build recomendada");
  });

  it("solo con un cono B y sin sets: lo usa, lo dice con su prioridad y no avisa que no hay build", () => {
    const out = editor({ catalog: catalog({ recommendedCones: [{ id: 21001, priority: "B", position: 1 }] }) });
    expect(out).toContain('aria-label="Cono de luz: Solo uno, nivel 80, S1"');
    expect(out).toContain("Empezás con el cono recomendado, Solo uno (prioridad B).");
    expect(out).not.toContain("todavía no tiene build recomendada en AstralMeta");
  });

  it("el aviso de 'empieza sin cono' solo sale si no aplica ninguna prioridad (R37)", () => {
    const out = editor({ catalog: catalog({ recommendedCones: [{ id: 99999, priority: "A", position: 1 }] }) });
    expect(out).toContain("todavía no tiene build recomendada en AstralMeta");
  });

  it("sin stat principal recomendado y con varios posibles, la ranura queda vacía y la nota lo dice (R37, L50)", () => {
    const out = editor({ catalog: catalog({ recommendedRelics: { ...REC, mainStats: { BODY: ["CriticalDamageBase"], NECK: ["QuantumAddedRatio"], OBJECT: ["AttackAddedRatio"] } } }) });
    expect(out).toContain('aria-label="Pies: vacía. Vacía"');
    expect(out).toContain("Pies queda vacía: no tiene stat principal recomendado.");
  });
});

describe("editor: sin build recomendada (R37)", () => {
  it("arranca sin cono ni reliquias y lo dice", () => {
    const out = editor({ catalog: catalog({ recommendedCones: [] }) });
    expect(out).toContain("todavía no tiene build recomendada en AstralMeta");
    expect(out).toContain('aria-label="Cono de luz: sin cono. Vacía"');
  });

  it("un cono recomendado que no está en el catálogo de su vía tampoco se usa, y también lo dice (JD-A-003)", () => {
    const out = editor({ catalog: catalog({ recommendedCones: [{ id: 99999, priority: "S", position: 1 }] }) });
    expect(out).toContain('aria-label="Cono de luz: sin cono. Vacía"');
    expect(out).toContain("todavía no tiene build recomendada en AstralMeta");
  });
});

describe("editor: personaje ya guardado (R31, punto 1)", () => {
  it("uno de Enka avisa antes de guardar que pasa a ser a mano, y muestra su origen", () => {
    const out = editor({ stored: stored({ origen: "enka" }), cones: [{ id: 23001, name: "En la noche", rarity: 5, icon: null }] });
    expect(out).toContain("Editar personaje");
    expect(out).toContain("Este personaje viene de Enka");
    expect(out).toContain("pasa a ser <b");
    expect(out).toContain("Enka");
    expect(out).toContain("Sin cambios");
  });

  it("el aviso de Enka dice que la próxima sincronización lo vuelve a reemplazar si sigue en la vitrina (Diseño T13)", () => {
    const out = editor({ stored: stored({ origen: "enka" }) });
    expect(out).toContain("Al guardarlo pasa a ser <b");
    expect(out).toContain("la próxima sincronización lo vuelve a reemplazar con lo de Enka si sigue en tu vitrina");
    expect(out).not.toContain("no lo pisa");
    expect(out).not.toContain("te pregunta");
  });

  it("no dice que empieza al máximo ni que no tiene build recomendada (JD-A-002)", () => {
    const out = editor({ stored: stored({ origen: "manual" }), catalog: catalog({ recommendedCones: [] }) });
    expect(out).toContain("Editar personaje");
    expect(out).not.toContain("Empezás con el personaje al máximo");
    expect(out).toContain("Ves lo que tenés guardado");
    expect(out).not.toContain("todavía no tiene build recomendada");
  });

  it("uno a mano no avisa nada de eso", () => {
    expect(editor({ stored: stored({ origen: "manual" }) })).not.toContain("viene de Enka");
  });

  it("las reliquias guardadas siguen en su ranura con su id, y el panel invita a editarlas", () => {
    const out = editor({ stored: stored({ reliquias: [relicApi({ id: 61083, nombre: "Traje del genio", principal: { ...relicApi().principal, afijoId: 5 } })] }) });
    expect(out).toContain('aria-label="Torso: Traje del genio, +15"');
    expect(out).toContain("el cono de luz, las reliquias, las trazas o los Eidolones");
    expect(out).not.toContain("Empezás con la build recomendada");
  });

  it("una pieza sin datos bloquea el guardado y lo explica, sin descartarla en silencio", () => {
    const out = editor({ stored: stored({ reliquias: [relicApi({ sinDatos: true, nombre: null, rareza: null, icono: null, set: null })] }) });
    expect(out).toContain("No se puede guardar todavía");
    expect(out).toContain("Cambiá esas piezas o quitalas");
    expect(out).toContain("La pieza de Torso (BODY) (id 61061) todavía no está en el catálogo de AstralMeta.");
    expect(out).toContain("Corregí esto:");
  });

  it("un cono que el catálogo de su vía no tiene se marca para corregir", () => {
    const out = editor({ stored: stored({ conoDeLuz: { ...characterApi().conoDeLuz!, id: 99999, sinDatos: true, nombre: null, rareza: null, imagen: null } }) });
    expect(out).toContain("No se puede guardar todavía");
    expect(out).toContain("El cono de luz 99999 no está en el catálogo para la vía de este personaje.");
    expect(out).toContain("Corregir");
  });
});

describe("barra de guardado", () => {
  const base: ComponentProps<typeof SaveBar> = {
    status: "dirty",
    saving: false,
    error: null,
    retry: false,
    loginHref: null,
    issues: [],
    blocked: false,
    folded: false,
    savedHref: null,
    onSave: vi.fn(),
    onGoto: vi.fn(),
    onFold: vi.fn(),
    issuesRef: { current: null },
    savedRef: { current: null },
    errorRef: { current: null },
  };
  const bar = (over: Partial<ComponentProps<typeof SaveBar>> = {}) => inProvider(createElement(SaveBar, { ...base, ...over }));

  it("mientras guarda, el botón queda aria-disabled y dice Guardando", () => {
    expect(bar({ saving: true })).toMatch(/aria-disabled="true"[^>]*>(?:<span[^>]*><\/span>)?Guardando…/);
  });

  it("un error de guardado no se pierde: dice que no se perdió nada y deja reintentar", () => {
    const out = bar({ error: "No pudimos guardar: el servicio no está disponible. No perdiste nada: probá de nuevo en unos minutos.", retry: true });
    expect(out).toContain('role="alert"');
    expect(out).toContain("No perdiste nada");
    expect(out).toContain("Reintentar guardado");
  });

  it("sesión vencida: el borrador sigue ahí y se puede iniciar sesión en otra pestaña", () => {
    const out = bar({ error: "Tu sesión venció. No perdiste nada: iniciá sesión en otra pestaña y volvé a tocar Guardar.", retry: true, loginHref: "/ingresar?next=/mis-personajes/1102/editar" });
    expect(out).toMatch(/<a[^>]*href="\/ingresar\?next=\/mis-personajes\/1102\/editar"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*>Iniciar sesión en otra pestaña/);
    expect(out).toContain("No perdiste nada");
  });

  it("personaje cambiado en otra pestaña: el error con la acción de recargar (JD-B-001)", () => {
    const error = "Este personaje cambió en otra pestaña o con una sincronización. Recargá la página para ver la versión nueva; lo que editaste acá no se guardó.";
    const out = bar({ error, retry: true, onReload: vi.fn() });
    expect(out).toContain(error);
    expect(out).toMatch(/<button[^>]*min-h-12[^>]*>Recargar la página<\/button>/);
    expect(bar({ error: "x", retry: true })).not.toContain("Recargar la página");
  });

  it("guardado y sin cambios: 'Guardado' (sin poder repetir) y el enlace a Mis personajes", () => {
    const out = bar({ status: "saved", savedHref: "/mis-personajes#personaje-1102" });
    expect(out).toMatch(/aria-disabled="true"[^>]*>(?:<svg.*?<\/svg>)?Guardado/);
    expect(out).toContain("No hay cambios nuevos para guardar.");
    expect(out).toMatch(/<a[^>]*href="\/mis-personajes#personaje-1102"[^>]*>Ver en Mis personajes/);
    expect(out).toContain("Quedó como personaje a mano");
  });

  it("sin cambios sobre algo ya guardado el botón queda apagado y dice 'Sin cambios', como tras guardar (Diseño T13)", () => {
    const out = bar({ status: "clean" });
    expect(out).toMatch(/aria-disabled="true"[^>]*>(?:<svg.*?<\/svg>)?Sin cambios/);
    expect(out).toContain("No hay cambios nuevos para guardar.");
    expect(out).not.toContain("Guardar personaje");
  });

  it("apagado solo si de verdad no hay nada que guardar: un reintento, problemas o un personaje nuevo siguen activos", () => {
    const active = (out: string, text: string) => expect(out).toMatch(new RegExp(`<button(?![^>]*aria-disabled="true")[^>]*>(?:<svg.*?</svg>)?${text}`));
    active(bar({ status: "clean", retry: true }), "Reintentar guardado");
    active(bar({ status: "clean", issues: [{ campo: "nivel", mensaje: "x", slot: "level" as const }] }), "Guardar personaje");
    active(bar({ status: "new" }), "Guardar personaje");
    active(bar({ status: "dirty" }), "Guardar personaje");
    expect(bar({ status: "clean", saving: true })).toMatch(/aria-disabled="true"[^>]*>(?:<span[^>]*><\/span>)?Guardando…/);
  });

  it("los problemas se pliegan a una línea con el conteo y 'Ver' (L18), y plegados siguen avisando", () => {
    const issues = [
      { campo: "nivel", mensaje: "El nivel tiene que estar entre 1 y 80.", slot: "level" as const },
      { campo: "eidolon", mensaje: "El Eidolón va de 0 a 6.", slot: "eidolons" as const },
    ];
    const open = bar({ issues });
    expect(open).toContain("No se puede guardar todavía");
    expect(open).toContain("estas 2 cosas");
    expect(open).toContain("El Eidolón va de 0 a 6.");
    const folded = bar({ issues, folded: true });
    expect(folded).toContain("2 cosas por corregir");
    expect(folded).toMatch(/aria-expanded="false"/);
    expect(folded).not.toContain("El Eidolón va de 0 a 6.");
    expect(bar({ issues: issues.slice(0, 1), folded: true })).toContain("1 cosa por corregir");
  });

  it("el aviso de problemas tiene altura máxima: no tapa el editor", () => {
    expect(bar({ error: "x" })).toContain("max-h-[38dvh]");
  });
});

describe("avisos en la hoja del móvil (tapa la barra de guardado)", () => {
  const notices = (over: Partial<ComponentProps<typeof SheetNotices>> = {}) =>
    inProvider(createElement(SheetNotices, { slot: "cone", issues: [], error: null, loginHref: null, savedHref: null, onShowIssues: () => undefined, ...over }));

  it("el conteo de problemas es un botón que lleva a la lista, y se lee el problema de la ranura abierta", () => {
    const out = notices({
      issues: [
        { campo: "conoDeLuz.id", mensaje: "El cono no es de su vía.", slot: "cone" },
        { campo: "nivel", mensaje: "El nivel no es válido.", slot: "level" },
      ],
    });
    expect(out).toMatch(/<button[^>]*min-h-12[^>]*>[\s\S]*2 cosas por corregir[\s\S]*Ver[\s\S]*<\/button>/);
    expect(out).toContain("El cono no es de su vía.");
    expect(out).not.toContain("El nivel no es válido.");
  });

  it("un error de guardado y el acceso para iniciar sesión se ven sin cerrar la hoja", () => {
    const out = notices({ error: "Tu sesión venció.", loginHref: "/ingresar" });
    expect(out).toContain('role="alert"');
    expect(out).toContain("Tu sesión venció.");
    expect(out).toContain('href="/ingresar"');
  });

  it("personaje cambiado: la acción de recargar también en la hoja (JD-B-001)", () => {
    const out = notices({ error: "Este personaje cambió.", onReload: () => undefined });
    expect(out).toMatch(/<button[^>]*min-h-12[^>]*>Recargar la página<\/button>/);
    expect(notices({ error: "Este personaje cambió." })).not.toContain("Recargar la página");
  });

  it("guardado: el enlace a Mis personajes (L16); sin nada que avisar no ocupa lugar", () => {
    expect(notices({ savedHref: "/mis-personajes#personaje-1102" })).toContain('href="/mis-personajes#personaje-1102"');
    expect(html(createElement(SheetNotices, { slot: "cone", issues: [], error: null, loginHref: null, savedHref: null, onShowIssues: () => undefined }))).toBe("");
  });
});

describe("paneles", () => {
  const dispatch = vi.fn();
  const draft = (over: Partial<CharacterDraft> = {}): CharacterDraft => ({
    ...initialDraft({ characterId: 1102, nodes: TRACES, variantId: 1102, enhanced: false, coneId: 23001 }),
    ...over,
  });

  it("nivel: campo escribible entre - y +, saltos a los topes y, en un nivel compartido, sin ascender o ascendido", () => {
    const out = html(createElement(LevelPanel, { draft: draft({ level: 70, promotion: 6 }), dispatch, trailblazer: null, trimmed: [] }));
    expect(out).toContain('aria-label="Nivel, de 1 a 80"');
    expect(out).toContain('inputMode="numeric"');
    expect(out).toContain('aria-label="Bajar nivel"');
    expect(out).toContain('aria-label="Subir nivel"');
    expect(out).toContain("Sin ascender");
    expect(out).toContain("Ascendido");
    for (const cap of [20, 30, 40, 50, 60, 70, 80]) expect(out).toContain(`>${cap}</button>`);
    expect(out).not.toContain("Masculino");
  });

  it("nivel: fuera de un nivel compartido no hay elección de ascensión", () => {
    const out = html(createElement(LevelPanel, { draft: draft(), dispatch, trailblazer: null, trimmed: [] }));
    expect(out).not.toContain("Sin ascender");
    expect(out).toContain("Ascensión 6");
  });

  it("nivel: el aviso de trazas recortadas va debajo de los controles, en un lugar de alto fijo", () => {
    const out = html(createElement(LevelPanel, { draft: draft(), dispatch, trailblazer: null, trimmed: [{ pointId: 1102101, was: 1 }] }));
    expect(out).toContain("Una traza se apagó o bajó");
    expect(out.indexOf("Subir nivel")).toBeLessThan(out.indexOf("Una traza se apagó"));
    expect(out).toContain("min-h-[5.5rem]");
    expect(out).not.toMatch(/aria-live/);
  });

  it("nivel: solo el Trazacaminos elige masculino o femenino", () => {
    const out = html(createElement(LevelPanel, { draft: draft(), dispatch, trailblazer: { characterId: 1102 }, trimmed: [] }));
    expect(out).toContain("Masculino");
    expect(out).toContain("Femenino");
  });

  it("el aviso de recorte no culpa al nivel de ahora: puede haberse vuelto a subir", () => {
    const out = html(createElement(TrimNote, { changed: [{ pointId: 1, was: 1 }] }));
    expect(out).not.toContain("de ahora no las alcanza");
    expect(out).toContain("Todas al máximo");
  });

  it("el aviso de recorte cuenta bien en singular y plural", () => {
    expect(html(createElement(TrimNote, { changed: [{ pointId: 1, was: 1 }, { pointId: 2, was: 1 }] }))).toContain("2 trazas se apagaron o bajaron");
    expect(html(createElement(TrimNote, { changed: [] }))).toBe("");
  });

  it("Eidolones: seis botones, los activos marcados, con el nombre del catálogo", () => {
    const out = html(createElement(EidolonEditor, { draft: draft({ eidolon: 2 }), dispatch, catalog: catalog(), gender: "male" }));
    expect(out.match(/aria-pressed="true"/g)).toHaveLength(2);
    expect(out.match(/aria-pressed="false"/g)).toHaveLength(4);
    expect(out).toContain("Cortina de sangre");
    expect(out).toContain("Tocá el último activo para bajarlo");
  });

  it("cono: sin cono y sin build recomendada lo dice; con una recomendada ofrece usarla", () => {
    const cone = { id: 0, noData: false, name: null, rarity: null, icon: null, level: 80, promotion: 6, superimposition: 1 };
    const none = html(createElement(ConeEditor, { draft: draft({ lightCone: null }), dispatch, cone: null, cones: CONES, recommendedId: null, recommendedPriority: null, startedEmpty: true, pathLabel: "Cacería" }));
    expect(none).toContain("todavía no tiene build recomendada en AstralMeta");
    expect(none).not.toContain("Usar el recomendado");
    const withRec = html(createElement(ConeEditor, { draft: draft({ lightCone: null }), dispatch, cone: null, cones: CONES, recommendedId: 23001, recommendedPriority: "A", startedEmpty: false, pathLabel: "Cacería" }));
    expect(withRec).toContain("Usar el recomendado: En la noche (prioridad A)");
    expect(cone.id).toBe(0);
  });

  it("cono: nivel escribible, ascensión, superposición S1 a S5, cambiar y quitar", () => {
    const draftWith = draft({ lightCone: { id: 21001, level: 20, promotion: 1, superimposition: 3 } });
    const out = html(
      createElement(ConeEditor, {
        draft: draftWith,
        dispatch,
        cone: { id: 21001, noData: false, name: "Solo uno", rarity: 4, icon: null, level: 20, promotion: 1, superimposition: 3 },
        cones: CONES,
        recommendedId: 23001,
        recommendedPriority: "B",
        startedEmpty: false,
        pathLabel: "Cacería",
      }),
    );
    expect(out).toContain("Solo uno");
    expect(out).toContain('aria-label="Nivel del cono, de 1 a 80"');
    expect(out).toContain("Sin ascender");
    for (const n of [1, 2, 3, 4, 5]) expect(out).toContain(`>S${n}</button>`);
    expect(out).toContain("Cambiar");
    expect(out).toContain("Quitar cono");
    expect(out).toContain("Restaurar recomendado: En la noche (prioridad B)");
  });

  it("cono sin datos: no se puede guardar así y se dice, sin inventar el nombre", () => {
    const out = html(
      createElement(ConeEditor, {
        draft: draft({ lightCone: { id: 999, level: 80, promotion: 6, superimposition: 1 } }),
        dispatch,
        cone: { id: 999, noData: true, name: null, rarity: null, icon: null, level: 80, promotion: 6, superimposition: 1 },
        cones: CONES,
        recommendedId: null,
        recommendedPriority: null,
        startedEmpty: false,
        pathLabel: "Cacería",
      }),
    );
    expect(out).toContain("Sin datos todavía");
    expect(out).toContain("no tiene este cono de luz (id 999)");
  });

  it("trazas: aviso de alto fijo arriba, 'Todas al máximo', y la versión mejorada solo si el personaje la tiene", () => {
    const withEnhanced = html(createElement(TraceEditor, { draft: draft(), dispatch, catalog: catalog(), gender: "male", name: "Seele", trimmed: [] }));
    expect(withEnhanced).toContain("Todas al máximo");
    expect(withEnhanced).toContain("Versión mejorada");
    expect(withEnhanced).toContain("min-h-[5.5rem]");
    expect(withEnhanced).toContain("Tocá una para encenderla o apagarla.");
    const without = html(
      createElement(TraceEditor, { draft: draft(), dispatch, catalog: catalog({ traces: TRACES.filter((t) => t.id < 10_000_000) }), gender: "male", name: "Seele", trimmed: [] }),
    );
    expect(without).not.toContain("Versión mejorada");
  });

  it("trazas: el aviso de recorte ocupa el mismo lugar que la ayuda", () => {
    const out = html(createElement(TraceEditor, { draft: draft(), dispatch, catalog: catalog(), gender: "male", name: "Seele", trimmed: [{ pointId: 1102101, was: 1 }] }));
    expect(out).toContain("Una traza se apagó o bajó");
    expect(out).not.toContain("Todas arrancan al máximo");
  });

  it("campo numérico: valor, rango en el nombre accesible y botones de 48 px", () => {
    const out = html(createElement(LevelField, { label: "Nivel de la pieza", value: 15, min: 0, max: 15, prefix: "+", onCommit: vi.fn() }));
    expect(out).toContain('value="15"');
    expect(out).toContain('aria-label="Nivel de la pieza, de 0 a 15"');
    expect(out.match(/size-12/g)).toHaveLength(2);
    expect(out).toContain('aria-disabled="true"');
  });

  it("el borrador de un personaje guardado alcanza para armar el editor", () => {
    expect(toDraft(stored()).lightCone).toMatchObject({ id: 23001 });
  });
});

describe("selector de personajes (R36, R27)", () => {
  const list = [
    { id: 1102, name: "Seele", rarity: 5, element: "quantum" as const, path: "hunt" as const, icon: null },
    { id: 1101, name: "Bronya", rarity: 5, element: "wind" as const, path: "harmony" as const, icon: null },
    { id: 1001, name: "Hook", rarity: 4, element: "fire" as const, path: "destruction" as const, icon: null },
  ];
  const picker = (filters = {}) =>
    html(createElement(CharacterPicker, { characters: list, ownedIds: [1102], initialFilters: { query: "", path: null, element: null, rarity: null, ...filters } }));

  it("un h1, los tres filtros con conteos, el total y una barra propia desactivada hasta elegir", () => {
    const out = picker();
    expect(out.match(/<h1/g)).toHaveLength(1);
    expect(out).toContain("Elegí un personaje");
    expect(out).toContain('aria-label="Filtrar por vía"');
    expect(out).toContain('aria-label="Filtrar por elemento"');
    expect(out).toContain('aria-label="Filtrar por rareza"');
    expect(out).toContain("3 personajes");
    expect(out).toContain("Todavía no elegiste ninguno.");
    expect(out).toMatch(/aria-disabled="true"[^>]*>Elegí un personaje/);
    expect(out).toContain("fixed inset-x-0 bottom-0");
  });

  it("el que ya se tiene lo dice en su nombre accesible", () => {
    const out = picker();
    expect(out).toContain('aria-label="Seele, 5 estrellas, Cacería, Cuántico, ya guardado"');
    expect(out).toContain('aria-label="Hook, 4 estrellas, Destrucción, Fuego"');
    // El texto también lo dice, no solo el ícono (R27).
    expect(out.match(/Ya lo tenés/g)).toHaveLength(1);
  });

  it("los filtros de la URL se aplican y dicen cuántos quedan", () => {
    const out = picker({ rarity: 4 });
    expect(out).toContain("1 personaje con estos filtros");
    expect(out).toContain("Restablecer filtros");
    expect(out).not.toContain("Seele, 5");
  });

  it("sin coincidencias: estado vacío diseñado", () => {
    const out = picker({ path: "hunt", rarity: 4 });
    expect(out).toContain("Ningún personaje cumple esos filtros.");
  });
});

describe("- y + no abren el menú del navegador ni seleccionan texto (L53, Diseño T13)", () => {
  const out = html(createElement(LevelField, { label: "Nivel", value: 40, min: 1, max: 80, onCommit: vi.fn() }));
  const buttons = out.match(/<button[^>]*>/g)!;

  it("el campo de nivel usa el mismo botón que los substats: sin menú, sin selección y de 48 px", () => {
    expect(buttons).toHaveLength(2);
    for (const button of buttons) {
      expect(button).toContain("select-none");
      expect(button).toContain("[-webkit-touch-callout:none]");
      expect(button).toContain("touch-manipulation");
      expect(button).toContain("size-12");
    }
  });

  it("el ícono no recibe el toque: el evento siempre cae en el botón", () => {
    expect(out).toMatch(/<button[^>]*aria-label="Bajar nivel"[^>]*><span[^>]*pointer-events-none[^>]*><svg/);
    expect(out).toMatch(/<button[^>]*aria-label="Subir nivel"[^>]*><span[^>]*pointer-events-none[^>]*><svg/);
  });

  it("conserva sus nombres accesibles y el aria-disabled en los extremos", () => {
    const atMax = html(createElement(LevelField, { label: "Nivel", value: 80, min: 1, max: 80, onCommit: vi.fn() }));
    expect(/<button[^>]*aria-label="Subir nivel"[^>]*>/.exec(atMax)![0]).toContain('aria-disabled="true"');
    expect(/<button[^>]*aria-label="Bajar nivel"[^>]*>/.exec(atMax)![0]).not.toContain('aria-disabled="true"');
  });
});

describe("copiar el set completo (S5, Diseño T13)", () => {
  const src = (over: Partial<SetSource> = {}): SetSource => {
    const character = stored({
      characterId: 1101,
      varianteId: 1101,
      nombre: "Bronya",
      reliquias: [
        relicApi({ ranura: "HEAD", id: 61081, nombre: "Lentes del genio", set: { id: 108, nombre: "Genio de las estrellas relucientes", icono: "icon/relic/108.png", esPlanar: false } }),
        relicApi({ ranura: "BODY", id: 61083, nombre: "Traje del genio", set: { id: 108, nombre: "Genio de las estrellas relucientes", icono: "icon/relic/108.png", esPlanar: false } }),
      ],
    });
    return { characterId: character.id, name: character.name ?? "", icon: character.icon, relics: character.relics, ...over };
  };
  const mine = initialDraft({ characterId: 1102, nodes: TRACES, variantId: 1102, enhanced: false, coneId: null });

  it("el editor ofrece el botón de 48 px con su diálogo; el personaje actual no está entre los que se copian", () => {
    const other = stored({ characterId: 1101, varianteId: 1101, nombre: "Bronya", reliquias: [relicApi({ id: 61083 })] });
    const out = editor({ savedCharacters: [other, stored({ reliquias: [relicApi({ id: 61083 })] })] });
    expect(out).toMatch(/<button[^>]*aria-haspopup="dialog"[^>]*>(?:<svg.*?<\/svg>)?Copiar el set de otro personaje/);
    expect(out).toContain("Bronya");
    // El actual (Seele, 1102) no se ofrece como origen: aparece solo como título de la página.
    expect(out.match(/<h2[^>]*>Copiar el set/g)).toHaveLength(1);
    expect(out.replace(/<h1[\s\S]*?<\/h1>/, "").match(/Seele/g) ?? []).toHaveLength(0);
  });

  it("sin otros personajes con reliquias el botón queda aria-disabled y lo explica", () => {
    for (const savedCharacters of [[], [stored({ characterId: 1101, varianteId: 1101, reliquias: [] })], [stored({ reliquias: [relicApi()] })]]) {
      const out = editor({ savedCharacters });
      const button = /<button[^>]*>(?:<svg.*?<\/svg>)?Copiar el set de otro personaje/.exec(out)![0];
      expect(button).toContain('aria-disabled="true"');
      expect(out).toContain("Ninguno de tus otros personajes guardados tiene reliquias");
    }
  });

  it("la lista: un botón de 48 px o más por personaje con su cantidad de piezas y sus sets", () => {
    const out = html(createElement(CopySetPanel, { sources: [src()], draft: mine, catalog: RELICS, onApply: vi.fn(), onClose: vi.fn() }));
    expect(out).toContain("Bronya");
    expect(out).toContain("2 piezas");
    expect(out).toContain("Genio de las estrellas relucientes");
    expect(out).toMatch(/<button[^>]*min-h-14[^>]*>/);
  });

  it("la confirmación tiene un encabezado que puede recibir el foco y nombra al personaje (T14)", () => {
    const out = html(
      createElement(CopySetConfirm, {
        name: "Bronya",
        plan: { copied: ["HEAD"], replaced: ["HEAD"], added: [], unusable: [], kept: [] },
        draft: { ...mine, relics: [{ slot: "HEAD" as const, id: 61081, level: 9, main: 1, subs: [] }] },
        catalog: RELICS,
        onConfirm: vi.fn(),
        onBack: vi.fn(),
      }),
    );
    expect(out).toMatch(/<h3[^>]*tabindex="-1"[^>]*>Confirmá la copia del set de (<!-- -->)?Bronya/);
  });

  it("la confirmación dice qué piezas ya puestas se reemplazan, cuáles ranuras se conservan y que no se guarda nada todavía", () => {
    const draft = { ...mine, relics: [{ slot: "HEAD" as const, id: 61081, level: 9, main: 1, subs: [] }, { slot: "HAND" as const, id: 61082, level: 15, main: 1, subs: [] }] };
    const out = html(
      createElement(CopySetConfirm, {
        name: "Bronya",
        plan: { copied: ["HEAD", "BODY"], replaced: ["HEAD"], added: ["BODY"], unusable: [], kept: ["HAND", "FOOT", "NECK", "OBJECT"] },
        draft,
        catalog: RELICS,
        onConfirm: vi.fn(),
        onBack: vi.fn(),
      }),
    );
    expect(out).toContain("Se van a reemplazar estas piezas");
    expect(out).toContain("Cabeza: Lentes del genio");
    expect(out).toContain("Se agregan: Torso");
    expect(out).toContain("Quedan como están: Manos, Pies, Esfera planar y Cuerda de enlace");
    expect(out).toContain("No se guarda nada hasta que toques Guardar");
    expect(out).toContain("Reemplazar y copiar");
    expect(out).toContain("Elegir otro personaje");
  });
});
