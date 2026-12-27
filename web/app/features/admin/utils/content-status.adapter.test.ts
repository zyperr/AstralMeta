import { describe, expect, it } from "vitest";
import { ASSET_BASE } from "../../../core/utils/assets";
import type {
  CharacterContentStatusApi,
  ContentStatus,
  TierStatusApi,
} from "../interfaces/content-status.interface";
import { toContentStatus } from "./content-status.adapter";

const counts = { SS: 0, S: 0, A: 0, B: 0, C: 0 };

const tier = (mode: string, patch: Partial<TierStatusApi> = {}): TierStatusApi => ({
  mode,
  patch: null,
  updatedAt: null,
  counts,
  ...patch,
});

const emptyTiers = [tier("MOC"), tier("PURE_FICTION"), tier("APOCALYPTIC_SHADOW")];

const character = (patch: Partial<CharacterContentStatusApi> = {}): CharacterContentStatusApi => ({
  id: 1001,
  name: "Siete de Marzo",
  rarity: 4,
  element: "Ice",
  path: "Knight",
  icon: "https://cdn.example/icon/character/1001.png",
  has_build: true,
  has_summary: false,
  ...patch,
});

function convert(tiers: unknown, characters: unknown = []): ContentStatus {
  const status = toContentStatus({ tiers, characters });
  if (!status) throw new Error("estructura no reconocida");
  return status;
}

describe("toContentStatus: tier lists", () => {
  it("resume un modo publicado con sus segmentos de SS a C y la fecha en UTC", () => {
    const [moc] = convert([
      tier("MOC", {
        patch: "3.8",
        updatedAt: "2026-12-22T23:30:00.000Z",
        counts: { C: 4, SS: 8, S: 12, A: 14, B: 0 },
      }),
      ...emptyTiers.slice(1),
    ]).tiers;

    expect(moc).toEqual({
      mode: "MOC",
      label: "Recuerdo turbulento",
      href: "/admin/tier-list?modo=moc",
      segments: [
        { tier: "SS", rank: "SS", count: 8 },
        { tier: "S", rank: "S", count: 12 },
        { tier: "A", rank: "A", count: 14 },
        { tier: "C", rank: "C", count: 4 },
      ],
      summary: "38 personajes, parche 3.8",
      breakdown: "SS: 8, S: 12, A: 14, C: 4",
      updatedLabel: "22 de diciembre de 2026",
    });
  });

  it("un modo vacío está sin publicar y no tiene fecha", () => {
    const [, fiction] = convert(emptyTiers).tiers;
    expect(fiction).toMatchObject({
      label: "Pura ficción",
      href: "/admin/tier-list?modo=pure-fiction",
      segments: [],
      summary: "Sin publicar",
      breakdown: "",
      updatedLabel: null,
    });
  });

  it("usa el singular con un solo personaje", () => {
    const [moc] = convert([
      tier("MOC", { patch: "3.8", counts: { ...counts, S: 1 } }),
      ...emptyTiers.slice(1),
    ]).tiers;
    expect(moc.summary).toBe("1 personaje, parche 3.8");
  });

  it("ordena los modos conocidos aunque lleguen en otro orden", () => {
    expect(convert([...emptyTiers].reverse()).tiers.map((item) => item.mode)).toEqual([
      "MOC",
      "PURE_FICTION",
      "APOCALYPTIC_SHADOW",
    ]);
  });

  it("muestra un modo desconocido con su valor crudo y sin enlace", () => {
    const tiers = convert([...emptyTiers, tier("ANOMALY")]).tiers;
    expect(tiers).toHaveLength(4);
    expect(tiers[3]).toMatchObject({ mode: "ANOMALY", label: "ANOMALY", href: null });
  });

  it("un tier desconocido cuenta en el total y tiene su segmento al final", () => {
    const [moc] = convert([
      tier("MOC", { patch: "3.8", counts: { ...counts, D: 2, SS: 1 } }),
      ...emptyTiers.slice(1),
    ]).tiers;
    expect(moc.segments).toEqual([
      { tier: "SS", rank: "SS", count: 1 },
      { tier: "D", rank: null, count: 2 },
    ]);
    expect(moc.summary).toBe("3 personajes, parche 3.8");
    expect(moc.breakdown).toBe("SS: 1, D: 2");
  });
});

describe("toContentStatus: personajes", () => {
  it("convierte al modelo de pantalla y respeta el orden de la API", () => {
    const { characters } = convert(emptyTiers, [
      character({ id: 1224, name: "Siete de Marzo", element: "Imaginary", path: "Rogue" }),
      character(),
    ]);

    expect(characters.map((item) => item.id)).toEqual([1224, 1001]);
    expect(characters[1]).toEqual({
      id: 1001,
      name: "Siete de Marzo",
      icon: "https://cdn.example/icon/character/1001.png",
      element: "ice",
      elementLabel: "Hielo",
      path: "preservation",
      pathLabel: "Preservación",
      hasBuild: true,
      hasSummary: false,
    });
  });

  it("muestra el nombre del Trazacaminos", () => {
    const [first] = convert(emptyTiers, [character({ name: "{NICKNAME}" })]).characters;
    expect(first.name).toBe("Trazacaminos");
  });

  it.each(["Foo", "constructor"])("no omite un elemento o vía desconocidos (%s)", (raw) => {
    const { characters } = convert(emptyTiers, [character({ element: raw, path: raw })]);
    expect(characters).toHaveLength(1);
    expect(characters[0]).toMatchObject({
      element: null,
      elementLabel: `Elemento desconocido (${raw})`,
      path: null,
      pathLabel: `Vía desconocida (${raw})`,
    });
  });

  it("completa un icono relativo y deja vacío el que falta", () => {
    const { characters } = convert(emptyTiers, [
      character({ icon: "icon/character/1001.png" }),
      character({ id: 1002, icon: "" }),
    ]);
    expect(characters.map((item) => item.icon)).toEqual([`${ASSET_BASE}icon/character/1001.png`, ""]);
  });
});

describe("toContentStatus: estructura no reconocida", () => {
  it.each<[string, unknown]>([
    ["nada", undefined],
    ["una lista", []],
    ["sin personajes", { tiers: emptyTiers }],
    ["sin tiers", { characters: [] }],
    ["sin un modo conocido", { tiers: emptyTiers.slice(1), characters: [] }],
    ["con un modo repetido", { tiers: [...emptyTiers, tier("MOC")], characters: [] }],
    ["con un modo sin conteos", { tiers: [{ mode: "MOC" }, ...emptyTiers.slice(1)], characters: [] }],
    [
      "con un conteo que no es número",
      { tiers: [tier("MOC", { counts: { SS: "8" } as never }), ...emptyTiers.slice(1)], characters: [] },
    ],
    ["con un personaje sin id", { tiers: emptyTiers, characters: [character({ id: "1" as never })] }],
    ["con un personaje sin marca", { tiers: emptyTiers, characters: [character({ has_build: undefined })] }],
    ["con un personaje nulo", { tiers: emptyTiers, characters: [character(), null] }],
  ])("%s devuelve null", (_, body) => {
    expect(toContentStatus(body)).toBeNull();
  });
});
