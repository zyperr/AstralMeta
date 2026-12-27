import { describe, expect, it } from "vitest";
import type { TeamGroup } from "../interfaces/character-teams.interface";
import {
  GROUP_DESCRIPTION,
  GROUP_LABEL,
  GROUP_ORDER,
  defaultGroupId,
  formatBonus,
  formatCount,
  formatDate,
  formatPercent,
  formatRounds,
  isPastPhase,
  isoDateLocal,
  isoDateUtc,
} from "./character.teams";

function group(id: TeamGroup["id"], filled: boolean): TeamGroup {
  return { id, teams: [], partners: [], hasData: filled };
}

describe("formatDate", () => {
  it("pasa AAAA-MM-DD a DD/MM/AAAA sin pasar por Date", () => {
    expect(formatDate("2026-11-18")).toBe("18/11/2026");
    expect(formatDate("2026-01-01")).toBe("01/01/2026");
  });
  it("deja intacto lo que no tiene ese formato", () => {
    expect(formatDate("18/11/2026")).toBe("18/11/2026");
    expect(formatDate("")).toBe("");
  });
});

describe("formatos numéricos", () => {
  it("porcentaje con coma decimal", () => {
    expect(formatPercent(1.91)).toBe("1,91%");
    expect(formatPercent(100)).toBe("100%");
    expect(formatPercent(24.4)).toBe("24,4%");
  });
  it("conteos con separador de miles, también de cuatro cifras", () => {
    expect(formatCount(14242)).toBe("14.242");
    expect(formatCount(1234)).toBe("1.234");
    expect(formatCount(341)).toBe("341");
  });
  it("rondas: null es 'sin dato', nunca 0 ni 99,99", () => {
    expect(formatRounds(10.78)).toBe("10,78");
    expect(formatRounds(10.7)).toBe("10,7");
    expect(formatRounds(null)).toBe("sin dato");
  });
});

describe("isPastPhase", () => {
  it("es verdadero solo si la fase terminó antes de hoy", () => {
    expect(isPastPhase("2026-12-14", "2026-12-15")).toBe(true);
    expect(isPastPhase("2026-12-14", "2027-01-01")).toBe(true);
  });
  it("el último día de la fase todavía no es una fase anterior", () => {
    expect(isPastPhase("2026-12-14", "2026-12-14")).toBe(false);
    expect(isPastPhase("2026-12-14", "2026-11-18")).toBe(false);
  });
});

describe("isoDateLocal / isoDateUtc", () => {
  it("formatean AAAA-MM-DD con ceros", () => {
    expect(isoDateUtc(new Date(Date.UTC(2026, 0, 5, 23, 59)))).toBe("2026-01-05");
    expect(isoDateLocal(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("defaultGroupId", () => {
  it("empieza en Sin eidolones si tiene datos", () => {
    expect(defaultGroupId([group("E0", true), group("E1_E2", true), group("E3_E6", true)])).toBe("E0");
  });
  it("si E0 está vacío, el primer grupo con datos", () => {
    expect(defaultGroupId([group("E0", false), group("E1_E2", false), group("E3_E6", true)])).toBe("E3_E6");
    expect(defaultGroupId([group("E0", false), group("E1_E2", true), group("E3_E6", true)])).toBe("E1_E2");
  });
  it("sin datos en ninguno, E0", () => {
    expect(defaultGroupId([group("E0", false), group("E1_E2", false), group("E3_E6", false)])).toBe("E0");
  });
});

describe("nombres de grupo", () => {
  it("usa los nombres de la web, en orden", () => {
    expect(GROUP_ORDER.map((id) => GROUP_LABEL[id])).toEqual(["Sin eidolones", "E1–E2", "E3–E6"]);
  });
});

describe("GROUP_DESCRIPTION", () => {
  // MocStats clasifica con este equipo y uno más del mismo piso (get_side_comp), de los tres que se usan.
  it("aclara que cuentan este equipo y otro, sin decir que sean todos", () => {
    expect(GROUP_DESCRIPTION.E0).toContain("de este equipo ni del otro");
    expect(GROUP_DESCRIPTION.E1_E2).toContain("de este equipo o del otro");
    expect(GROUP_DESCRIPTION.E3_E6).toContain("de este equipo o del otro");
  });
});

describe("formatBonus", () => {
  it("muestra el signo: es lo que se suma a la base", () => {
    expect(formatBonus(24.4)).toBe("+24,4%");
    expect(formatBonus(0.02)).toBe("+0,02%");
    expect(formatBonus(0)).toBe("+0%");
  });
});
