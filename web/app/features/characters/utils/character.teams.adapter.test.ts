import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CharacterTeamsApi, TeamCharacterApi } from "../interfaces/character-teams.interface";
import { toCharacterTeams } from "./character.teams.adapter";

const ICON = "https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/icon/character/";

function member(id: number, name: string, over: Partial<TeamCharacterApi> = {}): TeamCharacterApi {
  return { id, name, rarity: 5, path: "Memory", element: "Quantum", icon: `${ICON}${id}.png`, ...over };
}

function api(): CharacterTeamsApi {
  return {
    snapshot: {
      version: "4.7.1",
      phase_name: "Survival of the Fittest",
      phase_start: "2026-11-02",
      phase_end: "2026-12-14",
      collected_at: "2026-11-18",
      players: 14242,
    },
    play_stats: { speed: 145.67, energy_regen: 24.4 },
    groups: [
      {
        group: "E0",
        teams: [
          {
            usage: 1.91,
            avg_rounds: 10.78,
            characters: [
              member(1407, "Castorice"),
              member(1409, "Larganoche", { element: "Wind" }),
              member(1410, "Cirene"),
              member(1411, "Hyacine", { element: "Wind" }),
            ],
          },
        ],
        partners: [{ rate: 100, avg_rounds: 10.7, uses: 341, character: member(1409, "Hyacine", { element: "Wind" }) }],
      },
      { group: "E1_E2", teams: [], partners: [] },
      { group: "E3_E6", teams: [], partners: [] },
    ],
  };
}

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

describe("toCharacterTeams", () => {
  it("convierte una respuesta válida y conserva el orden de los 4 personajes", () => {
    const model = toCharacterTeams(api());
    expect(model).not.toBeNull();
    expect(model!.hasData).toBe(true);
    expect(model!.snapshot).toEqual({
      phase: { name: "Survival of the Fittest", start: "2026-11-02", end: "2026-12-14" },
      collectedAt: "2026-11-18",
      players: 14242,
    });
    expect(model!.playStats).toEqual({ speed: 145.67, energyRegen: 24.4 });
    expect(model!.groups.map((g) => g.id)).toEqual(["E0", "E1_E2", "E3_E6"]);
    const [team] = model!.groups[0].teams;
    expect(team.usage).toBe(1.91);
    expect(team.avgRounds).toBe(10.78);
    expect(team.members.map((m) => m.name)).toEqual(["Castorice", "Larganoche", "Cirene", "Hyacine"]);
    expect(team.members[0]).toMatchObject({ id: 1407, path: "remembrance", element: "quantum", rarity: 5 });
    expect(team.members[0].icon).toBe(`${ICON}1407.png`);
    const [partner] = model!.groups[0].partners;
    expect(partner).toMatchObject({ rate: 100, avgRounds: 10.7, uses: 341 });
    expect(partner.member.name).toBe("Hyacine");
  });

  it("marca hasData por grupo", () => {
    const model = toCharacterTeams(api())!;
    expect(model.groups.map((g) => g.hasData)).toEqual([true, false, false]);
  });

  it("conserva avg_rounds null (no lo convierte en 0 ni en 99,99)", () => {
    const data = api();
    data.groups[0].teams[0].avg_rounds = null;
    data.groups[0].partners[0].avg_rounds = null;
    const model = toCharacterTeams(data)!;
    expect(model.groups[0].teams[0].avgRounds).toBeNull();
    expect(model.groups[0].partners[0].avgRounds).toBeNull();
  });

  it("play_stats null o con todos los campos null queda en null; un campo null se conserva", () => {
    const none = api();
    none.play_stats = null;
    expect(toCharacterTeams(none)!.playStats).toBeNull();
    const empty = api();
    empty.play_stats = { speed: null, energy_regen: null };
    expect(toCharacterTeams(empty)!.playStats).toBeNull();
    const half = api();
    half.play_stats = { speed: null, energy_regen: 24.4 };
    expect(toCharacterTeams(half)!.playStats).toEqual({ speed: null, energyRegen: 24.4 });
  });

  it("sin recolección (snapshot null) no hay datos, aunque lleguen listas", () => {
    const data = api();
    data.snapshot = null;
    const model = toCharacterTeams(data)!;
    expect(model.snapshot).toBeNull();
    expect(model.hasData).toBe(false);
  });

  it("sin datos de la fase conserva el resto de la recolección", () => {
    const data = api();
    data.snapshot = { ...data.snapshot!, phase_name: null, phase_start: null, phase_end: null };
    const model = toCharacterTeams(data)!;
    expect(model.snapshot).toEqual({ phase: null, collectedAt: "2026-11-18", players: 14242 });
    expect(model.hasData).toBe(true);
    expect(warn).not.toHaveBeenCalled();
  });

  it("200 con las tres listas vacías: modelo sin datos, no null", () => {
    const data = api();
    data.groups = data.groups.map((g) => ({ ...g, teams: [], partners: [] }));
    const model = toCharacterTeams(data)!;
    expect(model.hasData).toBe(false);
    expect(model.groups).toHaveLength(3);
  });

  it("completa los grupos que falten, ordena y descarta grupos desconocidos", () => {
    const data = api();
    data.groups = [data.groups[0], { group: "E9", teams: [], partners: [] }];
    expect(toCharacterTeams(data)!.groups.map((g) => g.id)).toEqual(["E0", "E1_E2", "E3_E6"]);
    const reversed = api();
    reversed.groups.reverse();
    const model = toCharacterTeams(reversed)!;
    expect(model.groups.map((g) => g.id)).toEqual(["E0", "E1_E2", "E3_E6"]);
    expect(model.groups[0].teams).toHaveLength(1);
  });

  it("descarta el equipo cuyo personaje tiene vía o elemento desconocidos, y avisa", () => {
    const data = api();
    data.groups[0].teams.push({
      usage: 1,
      avg_rounds: 9,
      characters: [member(1, "A"), member(2, "B", { path: "Nueva" }), member(3, "C"), member(4, "D")],
    });
    data.groups[0].teams.push({
      usage: 1,
      avg_rounds: 9,
      characters: [member(1, "A"), member(2, "B", { element: "Nuevo" }), member(3, "C"), member(4, "D")],
    });
    const model = toCharacterTeams(data)!;
    expect(model.groups[0].teams).toHaveLength(1);
    expect(warn).toHaveBeenCalled();
  });

  it("descarta el compañero con vía o elemento desconocidos", () => {
    const data = api();
    data.groups[0].partners.push({
      rate: 50,
      avg_rounds: 9,
      uses: 20,
      character: member(7, "X", { element: "Nuevo" }),
    });
    expect(toCharacterTeams(data)!.groups[0].partners).toHaveLength(1);
  });

  it("descarta el equipo que no tiene exactamente 4 personajes", () => {
    const data = api();
    data.groups[0].teams.push({ usage: 1, avg_rounds: 9, characters: [member(1, "A"), member(2, "B")] });
    expect(toCharacterTeams(data)!.groups[0].teams).toHaveLength(1);
  });

  it("nombra a los Trazacaminos y a Siete de Marzo de forma distinguible", () => {
    const data = api();
    data.groups[0].teams[0].characters = [
      member(8001, "{NICKNAME}", { path: "Warrior", element: "Physical" }),
      member(8003, "{NICKNAME}", { path: "Knight", element: "Fire" }),
      member(1001, "Siete de Marzo", { path: "Knight", element: "Ice", rarity: 4 }),
      member(1224, "Siete de Marzo", { path: "Rogue", element: "Imaginary", rarity: 5 }),
    ];
    const [a, b, c, d] = toCharacterTeams(data)!.groups[0].teams[0].members;
    expect(a.name).toBe("Trazacaminos");
    expect(a.label).toBe("Trazacaminos, Destrucción, Físico");
    expect(b.label).toBe("Trazacaminos, Preservación, Fuego");
    expect(c.label).toBe("Siete de Marzo, Preservación, Hielo");
    expect(d.label).toBe("Siete de Marzo, Cacería, Imaginario");
    expect(new Set([a.label, b.label, c.label, d.label]).size).toBe(4);
  });

  it("omite el equipo con usage que no es un número, sin descartar el resto", () => {
    const data = api();
    data.groups[0].teams.push({ ...data.groups[0].teams[0], usage: "1,91" as unknown as number });
    const model = toCharacterTeams(data)!;
    expect(model.groups[0].teams).toHaveLength(1);
    expect(warn).toHaveBeenCalled();
  });

  it.each([
    ["no es un objeto", "texto"],
    ["es null", null],
    ["no trae groups", { snapshot: null, play_stats: null }],
    ["groups no es una lista", { snapshot: null, play_stats: null, groups: {} }],
    ["el snapshot no tiene la forma esperada", { ...api(), snapshot: { version: "4.7.1" } }],
    ["la fecha no es AAAA-MM-DD", { ...api(), snapshot: { ...api().snapshot, phase_end: "14/12/2026" } }],
  ])("forma desconocida (%s): devuelve null y avisa", (_caso, input) => {
    expect(toCharacterTeams(input as unknown as CharacterTeamsApi)).toBeNull();
    expect(warn).toHaveBeenCalled();
  });
});
