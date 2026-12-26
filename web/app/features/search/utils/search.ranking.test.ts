import { describe, expect, it } from "vitest";
import { normalize } from "../../../core/utils/facets";
import type { SearchEntry, SearchKind } from "../interfaces/search.interface";
import { searchEntries, suggestions } from "./search.ranking";

let nextId = 1;
function entry(
  name: string,
  rarity: 1 | 2 | 3 | 4 | 5 = 5,
  kind: SearchKind = "character",
  id = nextId++,
  keywords = "",
): SearchEntry {
  const base = {
    id,
    name,
    icon: "",
    href: `/x/${id}`,
    normalized: normalize(name),
    keywords: normalize(keywords),
  };
  if (kind === "material") {
    return { ...base, kind, rarity, group: "CommonMonsterDrop" };
  }
  if (kind === "character") {
    return { ...base, kind, rarity: rarity as 3 | 4 | 5, path: "hunt", element: "quantum" };
  }
  return { ...base, kind, rarity: rarity as 3 | 4 | 5, path: "hunt" };
}

const EMPTY = { characters: [], lightCones: [], materials: [] };

const names = (hits: { entry: SearchEntry }[]) => hits.map((h) => h.entry.name);

describe("searchEntries", () => {
  it("ignora acentos y mayúsculas en la consulta y en el nombre", () => {
    const entries = [entry("Cuántico Errante"), entry("Seele"), entry("Vía Láctea", 5, "lightCone")];
    expect(names(searchEntries(entries, "cuantico").characters)).toEqual(["Cuántico Errante"]);
    expect(names(searchEntries(entries, "VIA LACTEA").lightCones)).toEqual(["Vía Láctea"]);
    expect(names(searchEntries(entries, "via lactea").lightCones)).toEqual(["Vía Láctea"]);
  });

  it("consulta vacía o de espacios devuelve grupos vacíos", () => {
    const entries = [entry("Seele")];
    expect(searchEntries(entries, "")).toEqual(EMPTY);
    expect(searchEntries(entries, "   ")).toEqual(EMPTY);
  });

  it("colapsa espacios múltiples en la consulta", () => {
    const entries = [entry("Lobo Plateado")];
    expect(names(searchEntries(entries, "  lobo    plat ").characters)).toEqual(["Lobo Plateado"]);
  });

  it("ordena exacto < prefijo < inicio de palabra < contiene", () => {
    const entries = [
      entry("Contraseele"), // contiene
      entry("Mi Seele"), // inicio de palabra
      entry("Seelevar"), // prefijo
      entry("Seele"), // exacto
    ];
    const { characters } = searchEntries(entries, "seele");
    expect(names(characters)).toEqual(["Seele", "Seelevar", "Mi Seele", "Contraseele"]);
    expect(characters.map((h) => h.rank)).toEqual([0, 1, 2, 3]);
  });

  it("reconoce inicio de palabra tras guion, apóstrofo, paréntesis y comillas", () => {
    for (const name of ["Dan-Heng", "D'Heng", "Dan (Heng)", "Dan «Heng»", 'Dan "Heng"']) {
      const [hit] = searchEntries([entry(name)], "heng").characters;
      expect(hit.rank, name).toBe(2);
    }
  });

  it("desempata por rareza más alta, luego nombre y luego id", () => {
    const entries = [
      entry("Sa Cuatro", 4, "character", 10),
      entry("Sa Cinco B", 5, "character", 11),
      entry("Sa Cinco A", 5, "character", 12),
      entry("Sa Cinco A", 5, "character", 9),
    ];
    const { characters } = searchEntries(entries, "sa");
    expect(characters.map((h) => h.entry.id)).toEqual([9, 12, 11, 10]);
  });

  it("separa personajes y conos y corta cada grupo al límite", () => {
    const entries = [
      ...Array.from({ length: 10 }, (_, i) => entry(`Sol ${i}`, 4, "character")),
      ...Array.from({ length: 10 }, (_, i) => entry(`Sol ${i}`, 4, "lightCone")),
    ];
    const groups = searchEntries(entries, "sol", 3);
    expect(groups.characters).toHaveLength(3);
    expect(groups.lightCones).toHaveLength(3);
    expect(groups.lightCones.every((h) => h.entry.kind === "lightCone")).toBe(true);
    expect(searchEntries(entries, "sol").characters).toHaveLength(6);
  });

  describe("materiales", () => {
    const entries = [
      entry("Seele", 5, "character", 1),
      entry("Sol Eterno", 5, "lightCone", 2),
      entry("Núcleo de Bestia", 3, "material", 3, "Drop de enemigos"),
      entry("Sol Cristalizado", 4, "material", 4, "Sintetizable"),
    ];

    it("un material aparece solo en groups.materials", () => {
      const groups = searchEntries(entries, "nucleo");
      expect(names(groups.materials)).toEqual(["Núcleo de Bestia"]);
      expect(groups.characters).toEqual([]);
      expect(groups.lightCones).toEqual([]);
    });

    it("personajes, conos y materiales con el mismo texto se agrupan por separado", () => {
      const groups = searchEntries(entries, "sol");
      expect(names(groups.characters)).toEqual([]);
      expect(names(groups.lightCones)).toEqual(["Sol Eterno"]);
      expect(names(groups.materials)).toEqual(["Sol Cristalizado"]);
    });

    it("la categoría encuentra el material con matchedOn \"meta\"", () => {
      const { materials } = searchEntries(entries, "drop");
      expect(names(materials)).toEqual(["Núcleo de Bestia"]);
      expect(materials[0].matchedOn).toBe("meta");
      expect(materials[0].ranges).toEqual([]);
    });

    it("corta el grupo de materiales al límite", () => {
      const many = Array.from({ length: 10 }, (_, i) => entry(`Polvo ${i}`, 2, "material"));
      expect(searchEntries(many, "polvo", 4).materials).toHaveLength(4);
    });
  });

  it("no incluye entradas que no coinciden", () => {
    expect(searchEntries([entry("Seele")], "xyz")).toEqual(EMPTY);
  });

  describe("coincidencia por elemento o vía", () => {
    const entries = [
      entry("Seele", 5, "character", 1, "Cuántico Cacería"),
      entry("Sparkle", 4, "character", 2, "Cuántico Nihilidad"),
      entry("Welt", 5, "character", 3, "Imaginario Nihilidad"),
      entry("Dan Heng", 4, "character", 4, "Viento Cacería"),
      entry("En la noche", 5, "lightCone", 5, "Cacería"),
      entry("Ocaso", 4, "lightCone", 6, "Nihilidad"),
    ];

    it("\"cuantico\" devuelve los personajes cuánticos, 5★ primero, y ningún cono", () => {
      const { characters, lightCones } = searchEntries(entries, "cuantico");
      expect(names(characters)).toEqual(["Seele", "Sparkle"]);
      expect(lightCones).toEqual([]);
      expect(characters.every((h) => h.rank === 4 && h.matchedOn === "meta" && h.ranges.length === 0)).toBe(true);
    });

    it("\"caceria\" devuelve personajes y conos de Cacería", () => {
      const { characters, lightCones } = searchEntries(entries, "caceria");
      expect(names(characters)).toEqual(["Seele", "Dan Heng"]);
      expect(names(lightCones)).toEqual(["En la noche"]);
    });

    it("también coincide con el prefijo de la etiqueta y con la segunda palabra", () => {
      expect(names(searchEntries(entries, "cuan").characters)).toEqual(["Seele", "Sparkle"]);
      expect(names(searchEntries(entries, "nihil").lightCones)).toEqual(["Ocaso"]);
      expect(names(searchEntries(entries, "cuantico caceria").characters)).toEqual(["Seele"]);
    });

    it("las coincidencias de nombre van antes que las de elemento o vía", () => {
      const mixed = [
        entry("Seele", 5, "character", 1, "Cuántico Cacería"), // meta, 5★
        entry("Cuántico Errante", 4, "character", 2), // nombre (prefijo)
        entry("Mi Cuántico", 4, "character", 3), // nombre (inicio de palabra)
      ];
      const { characters } = searchEntries(mixed, "cuantico");
      expect(names(characters)).toEqual(["Cuántico Errante", "Mi Cuántico", "Seele"]);
      expect(characters.map((h) => h.matchedOn)).toEqual(["name", "name", "meta"]);
      expect(characters[0].ranges).toEqual([[0, 8]]);
    });

    it("\"uant\" (contiene en medio) no entra por elemento o vía", () => {
      expect(searchEntries(entries, "uant")).toEqual(EMPTY);
      expect(searchEntries(entries, "aceria")).toEqual(EMPTY);
    });

    it("las coincidencias por nombre marcan matchedOn \"name\"", () => {
      expect(searchEntries(entries, "seele").characters[0].matchedOn).toBe("name");
    });
  });

  describe("ranges sobre el nombre original", () => {
    it("coincidencia al inicio con acento", () => {
      const [hit] = searchEntries([entry("Cuántico")], "cuan").characters;
      expect(hit.ranges).toEqual([[0, 4]]);
      expect("Cuántico".slice(...hit.ranges[0])).toBe("Cuán");
    });

    it("coincidencia con acento en medio y nombre completo", () => {
      const [hit] = searchEntries([entry("Vía Láctea", 5, "lightCone")], "via lac").lightCones;
      expect("Vía Láctea".slice(...hit.ranges[0])).toBe("Vía Lác");
    });

    it("el rango no se desfasa tras un acento anterior", () => {
      const name = "Vía Láctea";
      const [hit] = searchEntries([entry(name, 5, "lightCone")], "lactea").lightCones;
      expect(hit.rank).toBe(2);
      expect(name.slice(...hit.ranges[0])).toBe("Láctea");
    });

    it("funciona con caracteres precompuestos y descompuestos", () => {
      const decomposed = "Cua\u0301ntico"; // "a" + acento combinante
      const [hit] = searchEntries([entry(decomposed)], "ntico").characters;
      expect(decomposed.slice(...hit.ranges[0])).toBe("ntico");
      const [hit2] = searchEntries([entry(decomposed)], "cuantico").characters;
      expect(decomposed.slice(...hit2.ranges[0])).toBe(decomposed);
    });

    it("coincidencia por contiene", () => {
      const [hit] = searchEntries([entry("Contraseele")], "seele").characters;
      expect(hit.ranges).toEqual([[6, 11]]);
    });
  });
});

describe("suggestions", () => {
  const entries = [
    entry("Seele", 5, "character", 1102),
    entry("Silver Wolf", 5, "character", 1006),
    entry("Dan Heng", 4, "character", 1001),
    entry("Aventurina", 5, "character", 1304),
    entry("En la noche", 5, "lightCone", 23001),
    entry("Antes del amanecer", 5, "lightCone", 23010),
    entry("Ocaso", 4, "lightCone", 21000),
    entry("Pasado", 3, "lightCone", 20000),
  ];

  it("solo 5★, ordenados por id descendente, sin rangos", () => {
    const groups = suggestions(entries);
    expect(names(groups.characters)).toEqual(["Aventurina", "Seele", "Silver Wolf"]);
    expect(names(groups.lightCones)).toEqual(["Antes del amanecer", "En la noche"]);
    expect(
      [...groups.characters, ...groups.lightCones].every((h) => h.entry.rarity === 5 && h.ranges.length === 0),
    ).toBe(true);
  });

  it("no sugiere materiales", () => {
    const withMaterials = [...entries, entry("Núcleo de Bestia", 5, "material", 99)];
    expect(suggestions(withMaterials).materials).toEqual([]);
    expect(
      [...suggestions(withMaterials).characters, ...suggestions(withMaterials).lightCones].every(
        (h) => h.entry.kind !== "material",
      ),
    ).toBe(true);
  });

  it("respeta el límite", () => {
    expect(suggestions(entries, 2).characters).toHaveLength(2);
  });

  it("incluye como máximo un Trazacaminos aunque haya varios de distinta vía", () => {
    const withTrailblazers = [
      ...entries,
      entry("Trazacaminos", 5, "character", 8001),
      entry("Trazacaminos", 5, "character", 8003),
      entry("Trazacaminos", 5, "character", 8009),
    ];
    const { characters } = suggestions(withTrailblazers);
    expect(names(characters).filter((n) => n === "Trazacaminos")).toHaveLength(1);
    expect(characters[0].entry.id).toBe(8009);
    expect(characters).toHaveLength(4);
  });
});

describe("rendimiento", () => {
  it("búsqueda en 2000 entradas por debajo de 20 ms en el peor caso", () => {
    const words = [
      "Seele", "Silver", "Wolf", "Cuántico", "Vía", "Láctea", "Estelar", "Noche", "Amanecer",
      "Lobo", "Plateado", "Dan", "Heng", "Imbibitor", "Lunae", "Sol", "Luna", "Fuego", "Hielo", "Rayo",
    ];
    const entries = Array.from({ length: 2000 }, (_, i) =>
      entry(
        `${words[i % words.length]} ${words[(i * 7 + 3) % words.length]} ${words[(i * 11 + 5) % words.length]}`,
        (3 + (i % 3)) as 3 | 4 | 5,
        i % 2 === 0 ? "character" : "lightCone",
        i,
        "Cuántico Cacería",
      ),
    );
    const queries = [
      "s", "se", "see", "seel", "seele", "c", "cu", "cuan", "cuant", "cuantic", "v", "vi", "via",
      "via ", "via l", "via lac", "via lacte", "l", "lo", "lob", "lobo", "lobo p", "p", "pl", "pla",
      "e", "es", "est", "estel", "n", "no", "noc", "a", "am", "aman", "d", "da", "dan", "dan h",
      "h", "he", "hen", "i", "im", "imb", "f", "fu", "fue", "r", "ra",
    ];
    searchEntries(entries, "se"); // calentamiento

    // El mejor de 5 por consulta: una pausa de la máquina no cuenta como lentitud de la búsqueda.
    const measure = (q: string) => {
      const t0 = performance.now();
      searchEntries(entries, q);
      return performance.now() - t0;
    };
    const times = queries.map((q) => Math.min(...Array.from({ length: 5 }, () => measure(q))));
    const worst = Math.max(...times);
    const average = times.reduce((a, b) => a + b, 0) / times.length;
    console.info(
      `[búsqueda] ${entries.length} entradas, ${queries.length} consultas: peor ${worst.toFixed(2)} ms, promedio ${average.toFixed(2)} ms`,
    );
    expect(worst).toBeLessThan(20);
  });
});
