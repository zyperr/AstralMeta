import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// Solo interesa el HTML del servidor: las acciones no se ejecutan y el router no existe.
vi.mock("../actions/game-account.actions", () => ({}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => "/mis-personajes",
}));

import { toGameAccountState } from "../utils/game-account.adapter";
import { toPlayerCharacters } from "../utils/player-character.adapter";
import type { CharacterCatalog, GameAccountState } from "../interfaces/player-character.interface";
import { accountApi, characterApi, pendingApi, relicApi, UID } from "../utils/__fixtures__/player-characters";
import { CharacterStage } from "./CharacterStage";
import { CharactersView } from "./CharactersView";
import { GameTab } from "./GameTab";
import { ConePanel, EidolonPanel, RelicPanel, TracesPanel } from "./SlotPanels";

const NBSP = "\u00a0";
const html = (element: ReactElement) => renderToStaticMarkup(element);

const state = (body: unknown): GameAccountState => {
  const result = toGameAccountState(body);
  if (!result) throw new Error("fixture inválido");
  return result;
};
const characters = (...over: Record<string, unknown>[]) =>
  toPlayerCharacters({ personajes: over.map((o) => characterApi(o)) }) ?? [];

const FUTURE = new Date(Date.now() + 10 * 60_000).toISOString();
const PAST = "2020-01-01T00:00:00.000Z";

describe("pestaña Juego de /cuenta (S1)", () => {
  const saved = { enka: 3, manual: 2 };

  it("la API no respondió: lo dice y deja reintentar, sin inventar un estado", () => {
    const out = html(createElement(GameTab, { state: null, saved: null }));
    expect(out).toContain("No pudimos leer el estado de tu UID");
    expect(out).toContain("Reintentar");
    expect(out).not.toContain("Obtener código");
    expect(out).not.toContain("UID vinculado");
  });

  it("sin vincular: pide el UID de 9 dígitos con su etiqueta y un botón para el código", () => {
    const out = html(createElement(GameTab, { state: state({ cuenta: null, pendiente: null }), saved: null }));
    expect(out).toContain("Vinculá tu cuenta del juego");
    expect(out).toMatch(/<label[^>]*for="[^"]+-uid"/);
    expect(out).toContain('inputMode="numeric"');
    expect(out).toContain('maxLength="9"');
    expect(out).toContain("Obtener código");
    expect(out).toMatch(/<button[^>]*disabled=""[^>]*>Obtener código/);
    expect(out).toContain('method="post"');
    expect(out).toContain("Nunca te pedimos usuario ni contraseña del juego");
    // Sin datos del juego antes de verificar (R9).
    expect(out).not.toContain("Nadia");
  });

  it("código pendiente: el código, copiarlo, los pasos, verificar, pedir otro y cambiar el UID", () => {
    const out = html(createElement(GameTab, { state: state({ cuenta: null, pendiente: pendingApi() }), saved: null }));
    expect(out).toContain("Ponelo en tu firma");
    expect(out).toContain("AM-7K4P2X");
    expect(out).toContain("Copiar código");
    expect(out).toContain("Pegá el código");
    expect(out).toContain("Verificar");
    expect(out).toContain("Pedir otro código");
    expect(out).toContain(`Cambiar el UID ${UID}`);
    expect(out).toContain("Después de verificar podés volver a tu firma anterior");
    expect(out).toContain("Vale hasta el");
    expect(out).toContain("Si pedís otro, este deja de valer.");
    // El estado de espera del código no aparece solo: es un texto fijo, no una región en vivo con cuenta.
    expect(out).not.toMatch(/aria-live/);
  });

  it("vinculado: UID, apodo, nivel, última sincronización, enlace a Mis personajes, sincronizar y desvincular", () => {
    const out = html(
      createElement(GameTab, {
        state: state({ cuenta: accountApi({ proximaEn: PAST }), pendiente: null }),
        saved,
      }),
    );
    expect(out).toContain("UID vinculado");
    expect(out).toContain(UID);
    expect(out).toContain("Nadia");
    expect(out).toContain("Nivel de Trazacaminos");
    expect(out).toContain("62");
    expect(out).toContain("Última sincronización");
    expect(out).toMatch(/<a[^>]*href="\/mis-personajes"[^>]*>Ver mis personajes<\/a>/);
    expect(out).toContain("Desvincular UID");
    expect(out).toContain('rel="noopener noreferrer"');
    expect(out).toContain("Enka.Network");
    // Sin espera: el botón de sincronizar está activo.
    expect(out).toMatch(/<button[^>]*aria-disabled="false"[^>]*>(?:<svg.*?<\/svg>)?Sincronizar/);
  });

  it("con espera hasta proximaEn: el botón queda aria-disabled y la cuenta no está en una región en vivo", () => {
    const out = html(
      createElement(GameTab, { state: state({ cuenta: accountApi({ proximaEn: FUTURE }), pendiente: null }), saved }),
    );
    expect(out).toMatch(/<button[^>]*aria-disabled="true"[^>]*>(?:<svg.*?<\/svg>)?Sincronizar/);
    expect(out).toMatch(/en <span[^>]*>\d+:\d{2}<\/span>/);
    expect(out).not.toMatch(/aria-live/);
    expect(out).not.toMatch(/role="(?:status|alert)"[^>]*>[^<]*\d+:\d{2}/);
  });

  it("la confirmación de desvincular dice qué se borra y qué se conserva", () => {
    const out = html(createElement(GameTab, { state: state({ cuenta: accountApi(), pendiente: null }), saved }));
    expect(out).toContain(`¿Desvincular el UID ${UID}?`);
    expect(out).toContain("3 personajes que vinieron de Enka");
    expect(out).toContain("2 que cargaste a mano");
    expect(out).toContain("Desvincular y borrar");
    expect(out).toMatch(/role="alertdialog"/);
    expect(out).toContain("Cancelar");
  });

  it("sin los conteos, la confirmación dice lo mismo con palabras generales", () => {
    const out = html(createElement(GameTab, { state: state({ cuenta: accountApi(), pendiente: null }), saved: null }));
    expect(out).toContain("Se borran el UID y los personajes que vinieron de Enka. Los que cargaste a mano se conservan.");
  });
});

describe("/mis-personajes (S1)", () => {
  it("sin UID ni personajes: explica cómo traerlos, con la órbita, y deja agregar uno a mano sin vincular", () => {
    const out = html(createElement(CharactersView, { account: null, characters: [] }));
    expect(out).toContain("Todavía no tenés personajes");
    expect(out).toMatch(/<a[^>]*href="\/cuenta\?pestana=juego"[^>]*>(?:<svg.*?<\/svg>)?Vincular mi UID/);
    expect(out).toContain("orbit-spin");
    expect(out).toMatch(/<a[^>]*href="\/mis-personajes\/agregar"[^>]*>(?:<svg.*?<\/svg>)?Agregar personaje/);
    expect(out.match(/Agregar personaje/g)).toHaveLength(1);
    expect(out).not.toContain("Sincronizar");
  });

  it("vitrina vacía (R16): con el UID vinculado explica cómo mostrar personajes y que no se borró nada", () => {
    const account = state({ cuenta: accountApi({ proximaEn: PAST }), pendiente: null }).account;
    const out = html(createElement(CharactersView, { account, characters: [] }));
    expect(out).toContain("No vimos personajes en tu vitrina");
    expect(out).toContain("No borramos nada de lo que ya tenías guardado");
    expect(out).toContain("Sin personajes por ahora");
    expect(out).toContain(`UID ${UID}`);
    expect(out).toContain("orbit-spin");
    expect(out).toMatch(/<a[^>]*href="\/mis-personajes\/agregar"[^>]*>(?:<svg.*?<\/svg>)?Agregar personaje/);
  });

  it("la lista: conteo, enlaces al detalle, origen, menú de quitar, aviso de vitrina y sin datos", () => {
    const account = state({ cuenta: accountApi({ proximaEn: PAST }), pendiente: null }).account;
    const list = characters(
      { characterId: 1301, varianteId: 1301, nombre: "Aventurino", actualizadoEn: "2026-12-30T14:05:00.000Z" },
      { characterId: 1302, varianteId: 1302, nombre: "Dr. Ratio", actualizadoEn: "2026-12-03T10:00:00.000Z" },
      { characterId: 1303, varianteId: 1303, nombre: "Ruan Mei", origen: "manual" },
      { characterId: 1498, varianteId: 1498, sinDatos: true, nombre: null, rareza: null, via: null, elemento: null, imagen: null, conoDeLuz: null, reliquias: [] },
    );
    const out = html(createElement(CharactersView, { account, characters: list }));

    expect(out).toContain("4 guardados · 3 de Enka · 1 a mano");
    expect(out).toContain('href="/mis-personajes/1301"');
    expect(out).toContain("Aventurino");
    expect(out).toContain("Nv 80 · E1 · En la noche");
    expect(out).toContain("Enka");
    expect(out).toContain("A mano");
    expect(out).toContain('aria-label="Más acciones de Aventurino"');
    expect(out).toContain('aria-haspopup="menu"');
    // Solo el que no vino en la última sincronización avisa (R11).
    expect(out.match(/Ya no aparece en tu vitrina del juego/g)).toHaveLength(1);
    expect(out).toContain("Sin datos todavía");
    expect(out).toContain("Personaje 1498");
    expect(out).toContain("Datos del juego: Enka.Network");
    expect(out).toMatch(/<a[^>]*href="\/mis-personajes\/agregar"[^>]*>(?:<svg.*?<\/svg>)?Agregar personaje/);
    expect(out.match(/Agregar personaje/g)).toHaveLength(1);
    expect(out).not.toContain("Elegir cuál queda");
    expect(out).toContain("Sincronizar");
  });

  it("la jerarquía de títulos no se salta niveles: h1, h2 y h3", () => {
    const account = state({ cuenta: accountApi({ proximaEn: PAST }), pendiente: null }).account;
    const out = html(createElement(CharactersView, { account, characters: characters({}) }));
    const levels = [...out.matchAll(/<h([1-6])[ >]/g)].map((m) => Number(m[1]));
    expect(levels[0]).toBe(1);
    for (let i = 1; i < levels.length; i += 1) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
    expect(levels.filter((n) => n === 1)).toHaveLength(1);
  });

  it("la confirmación de quitar existe como diálogo de alerta (cerrado)", () => {
    const out = html(createElement(CharactersView, { account: null, characters: characters({}) }));
    expect(out).toMatch(/<dialog[^>]*role="alertdialog"/);
  });
});

describe("detalle de un personaje (S1 y S2)", () => {
  const catalog: CharacterCatalog = {
    traces: [],
    eidolons: [
      { rank: 1, name: "Rastro de sangre", desc: "Daño #1[i]%.", params: [0.2], icon: null },
      { rank: 2, name: "Desde la sombra", desc: "Otro efecto.", params: [], icon: null },
    ],
  };

  it("el personaje al centro y sus nueve ranuras, con nombre accesible y nivel", () => {
    const [seele] = characters({});
    const out = html(createElement(CharacterStage, { character: seele, catalog }));

    expect(out).toContain("<h1");
    expect(out).toContain("Seele");
    expect(out).toContain("Nv 80");
    expect(out).toContain("Asc. 6");
    expect(out).toContain("Cuántico");
    expect(out).toContain("Cacería");
    expect(out.match(/aria-haspopup="dialog"/g)).toHaveLength(9);
    expect(out).toContain('aria-label="Torso: Camisa de cazador, +15"');
    expect(out).toContain('aria-label="Cabeza: vacía"');
    expect(out).toContain('aria-label="Cono de luz: En la noche, nivel 80, S1"');
    expect(out).toContain('aria-label="Eidolones: Eidolón 1 de 6"');
    expect(out).toContain("Retrato de Seele");
    expect(out).toContain('href="/mis-personajes"');
    // Solo lectura: lleva al editor, que vive en su propia ruta; nada de guardar ni de agregar acá.
    expect(out).toMatch(/<a[^>]*href="\/mis-personajes\/1102\/editar"[^>]*>(?:<svg.*?<\/svg>)?Editar<\/a>/);
    expect(out).not.toMatch(/Guardar|Agregar/);
  });

  it("la hoja del móvil es un <dialog> modal y el panel de escritorio queda aparte, cerrados al principio", () => {
    const [seele] = characters({});
    const out = html(createElement(CharacterStage, { character: seele, catalog }));
    expect(out).toContain("<dialog");
    expect(out).toContain("sheet-in");
    expect(out).toContain('aria-label="Detalle de la ranura"');
    expect(out).toContain("Elegí una ranura para ver su detalle");
  });

  it("un personaje sin datos todavía conserva su id y no inventa nombre ni retrato", () => {
    const [unknown] = characters({ characterId: 1498, varianteId: 1498, sinDatos: true, nombre: null, rareza: null, via: null, elemento: null, imagen: null, conoDeLuz: null, reliquias: [] });
    const out = html(createElement(CharacterStage, { character: unknown, catalog: null }));
    expect(out).toContain("Sin datos todavía");
    expect(out).toContain("Personaje 1498");
    expect(out).not.toContain("Retrato de");
  });

  describe("paneles de las ranuras", () => {
    it("reliquia: set, stat principal y substats con el valor truncado como el juego", () => {
      const [seele] = characters({});
      const out = html(createElement(RelicPanel, { relic: seele.relics[0] }));
      expect(out).toContain("Cazador de hielo");
      expect(out).toContain("Reliquia de caverna");
      expect(out).toContain("+15");
      expect(out).toContain("Daño CRIT");
      expect(out).toContain(`51,8${NBSP}%`);
      // 0.06156 → 6,1 % (no 6,2).
      expect(out).toContain("Prob. CRIT");
      expect(out).toContain(`6,1${NBSP}%`);
      expect(out).not.toContain(`6,2${NBSP}%`);
      expect(out).toContain("VEL");
      expect(out).toContain("4,6");
      expect(out).toContain("1 mejora");
      expect(out).toContain("Sin mejoras");
      expect(out).not.toContain("2 mejoras");
    });

    it("reliquia sin datos del catálogo: lo dice y muestra el id, sin valores inventados", () => {
      const sin = relicApi({
        id: 70001,
        sinDatos: true,
        nombre: null,
        rareza: null,
        icono: null,
        set: null,
        principal: { afijoId: 9, sinDatos: true, propiedad: null, nombre: null, valor: null, esPorcentaje: null },
        substats: [],
      });
      const [pc] = characters({ reliquias: [sin] });
      const out = html(createElement(RelicPanel, { relic: pc.relics[0] }));
      expect(out).toContain("Sin datos todavía");
      expect(out).toContain("Pieza 70001");
      expect(out).toContain("Afijo 9");
      expect(out).toContain("Sin substats guardados.");
    });

    it("ranura vacía", () => {
      expect(html(createElement(RelicPanel, { relic: undefined }))).toContain("vacía");
      expect(html(createElement(ConePanel, { cone: null }))).toContain("Sin cono de luz");
    });

    it("cono: nombre, nivel, ascensión y superposición", () => {
      const [seele] = characters({});
      const out = html(createElement(ConePanel, { cone: seele.lightCone }));
      expect(out).toContain("En la noche");
      expect(out).toContain("Superposición");
      expect(out).toContain("S1");
    });

    it("Eidolones: activos y sin activar, con los textos del catálogo", () => {
      const [seele] = characters({ eidolon: 1 });
      const out = html(createElement(EidolonPanel, { character: seele, catalog }));
      expect(out).toContain("Rastro de sangre");
      expect(out).toContain("Activo");
      expect(out).toContain("Sin activar");
      expect(out).toContain("Eidolón 1 de 6 activo.");
    });

    it("Eidolones sin catálogo: lo dice y conserva el nivel guardado", () => {
      const [seele] = characters({ eidolon: 2 });
      const out = html(createElement(EidolonPanel, { character: seele, catalog: null }));
      expect(out).toContain("No pudimos cargar los textos de los Eidolones");
      expect(out).toContain("E2");
    });

    it("trazas sin catálogo: lo dice, sin inventar el árbol", () => {
      const [seele] = characters({});
      const out = html(createElement(TracesPanel, { character: seele, catalog: null }));
      expect(out).toContain("No pudimos cargar el árbol de trazas");
      expect(out).toContain("Guardamos 2 trazas.");
    });

    it("trazas con catálogo: el árbol con sus nodos, el conteo y la leyenda", () => {
      const [seele] = characters({});
      const tree: CharacterCatalog = {
        eidolons: [],
        traces: [
          { id: 1102001, anchor: 1, preIds: [], maxLevel: 6, name: null, desc: null, params: [], icon: null, requiredPromotion: 0, properties: [] },
          { id: 1102101, anchor: 6, preIds: [], maxLevel: 1, name: "Sombra nocturna", desc: "Efecto.", params: [], icon: null, requiredPromotion: 2, properties: [] },
        ],
      };
      const out = html(createElement(TracesPanel, { character: seele, catalog: tree }));
      expect(out).toContain("1 de 1");
      expect(out).toContain("trazas activas");
      expect(out).toContain('aria-label="ATQ básico: nivel 6"');
      expect(out).toContain('aria-label="Sombra nocturna: activa"');
      expect(out).toContain("Apagada");
      expect(out).toContain("Bloqueada");
    });
  });
});
