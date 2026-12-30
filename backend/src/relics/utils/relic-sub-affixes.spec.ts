import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  parseRelicSubAffixes,
  relicSubAffixValue,
} from './relic-sub-affixes.js';

const properties = {
  HPDelta: { type: 'HPDelta', name: 'PV', percent: false },
  CriticalChanceBase: {
    type: 'CriticalChanceBase',
    name: 'Prob. CRIT',
    percent: true,
  },
};

const raw = {
  '2': {
    id: '2',
    affixes: {
      '1': {
        affix_id: '1',
        property: 'HPDelta',
        base: 13.548,
        step: 1.6935,
        step_num: 2,
      },
      '5': {
        affix_id: '5',
        property: 'CriticalChanceBase',
        base: 0.02592,
        step: 0.00324,
        step_num: 2,
      },
    },
  },
};

describe('parseRelicSubAffixes', () => {
  it('guarda la propiedad sin el sufijo Base y toma el nombre de properties', () => {
    const { rows, skipped } = parseRelicSubAffixes(raw, properties);

    expect(skipped).toEqual([]);
    expect(rows).toEqual([
      {
        group_id: 2,
        affix_id: 1,
        property: 'HPDelta',
        name: 'PV',
        is_percent: false,
        base: 13.548,
        step: 1.6935,
        step_num: 2,
      },
      {
        group_id: 2,
        affix_id: 5,
        property: 'CriticalChance',
        name: 'Prob. CRIT',
        is_percent: true,
        base: 0.02592,
        step: 0.00324,
        step_num: 2,
      },
    ]);
  });

  it('omite los afijos inválidos y los deja en skipped, sin tocar los demás', () => {
    const { rows, skipped } = parseRelicSubAffixes(
      {
        '2': {
          id: '2',
          affixes: {
            '1': { affix_id: '1', property: 'HPDelta', base: 1, step: 1 },
            '2': {
              affix_id: 'x',
              property: 'HPDelta',
              base: 1,
              step: 1,
              step_num: 2,
            },
            '3': {
              affix_id: '3',
              property: 'HPDelta',
              base: 'uno',
              step: 1,
              step_num: 2,
            },
            '4': {
              affix_id: '4',
              property: 'HPDelta',
              base: 1,
              step: 1,
              step_num: 0,
            },
            '6': {
              affix_id: '6',
              property: 'HPDelta',
              base: 1,
              step: 1,
              step_num: 3,
            },
          },
        },
        '3': { id: '3', affixes: [] },
      },
      properties,
    );

    expect(rows.map((r) => r.affix_id)).toEqual([6]);
    expect(skipped).toEqual(['2/1', '2/2', '2/3', '2/4', '3']);
  });

  it('usa la propiedad como nombre si falta en properties y devuelve vacío ante un JSON que no es objeto', () => {
    const { rows } = parseRelicSubAffixes(raw, {});
    expect(rows[1].name).toBe('CriticalChance');
    expect(rows[1].is_percent).toBe(false);
    expect(parseRelicSubAffixes([], properties)).toEqual({
      rows: [],
      skipped: [],
    });
    expect(parseRelicSubAffixes(null, properties)).toEqual({
      rows: [],
      skipped: [],
    });
  });

  it('ordena por grupo y afijo', () => {
    const { rows } = parseRelicSubAffixes(
      {
        '3': {
          id: '3',
          affixes: {
            '1': {
              affix_id: '1',
              property: 'HPDelta',
              base: 1,
              step: 1,
              step_num: 2,
            },
          },
        },
        ...raw,
      },
      properties,
    );
    expect(rows.map((r) => `${r.group_id}/${r.affix_id}`)).toEqual([
      '2/1',
      '2/5',
      '3/1',
    ]);
  });
});

describe('relicSubAffixValue', () => {
  it('suma base × cantidad más paso × mejoras', () => {
    expect(
      relicSubAffixValue({ base: 13.548, step: 1.6935 }, 2, 3),
    ).toBeCloseTo(13.548 * 2 + 1.6935 * 3, 10);
    expect(relicSubAffixValue({ base: 0.02592, step: 0.00324 }, 1, 0)).toBe(
      0.02592,
    );
  });
});

// --- Contra la respuesta real de Enka (fixture sanitizado) ---
interface Excerpt {
  relics: Record<
    string,
    { type: string; main_affix_id: string; sub_affix_id: string }
  >;
  relic_main_affixes: unknown;
  relic_sub_affixes: unknown;
  properties: unknown;
}
const read = (url: URL) => JSON.parse(readFileSync(url, 'utf8'));
const excerpt: Excerpt = read(
  new URL('./fixtures/relic-catalog-excerpt.json', import.meta.url),
);
const showcase = read(
  new URL('../../../test/fixtures/enka-showcase.json', import.meta.url),
);

describe('fórmula contra los _flat.props de Enka', () => {
  const subs = parseRelicSubAffixes(
    excerpt.relic_sub_affixes,
    excerpt.properties,
  ).rows;
  const subCatalog = new Map(
    subs.map((r) => [`${r.group_id}/${r.affix_id}`, r]),
  );
  const mains = new Map<
    string,
    { property: string; base: number; step: number }
  >();
  for (const [gid, group] of Object.entries(
    excerpt.relic_main_affixes as Record<
      string,
      {
        affixes: Record<
          string,
          { property: string; base: number; step: number }
        >;
      }
    >,
  )) {
    for (const [aid, affix] of Object.entries(group.affixes)) {
      mains.set(`${gid}/${aid}`, affix);
    }
  }

  it('reproduce el valor de los 184 substats y los 48 stats principales', () => {
    let relics = 0;
    let substats = 0;
    for (const avatar of showcase.detailInfo.avatarDetailList) {
      for (const relic of avatar.relicList) {
        relics++;
        const cat = excerpt.relics[String(relic.tid)];
        const enka = new Map<string, number>(
          relic._flat.props.map((p: { type: string; value: number }) => [
            p.type,
            p.value,
          ]),
        );
        // Principal: la propiedad conserva el sufijo Base, como en relic_main_affixes.
        const main = mains.get(`${cat.main_affix_id}/${relic.mainAffixId}`)!;
        expect(enka.get(main.property)).toBeCloseTo(
          main.base + main.step * (relic.level ?? 0),
          3,
        );
        // Substats: Enka nombra la propiedad sin Base, igual que la guardamos.
        const expected = new Map<string, number>();
        for (const sub of relic.subAffixList) {
          substats++;
          const row = subCatalog.get(`${cat.sub_affix_id}/${sub.affixId}`)!;
          expected.set(
            row.property,
            (expected.get(row.property) ?? 0) +
              relicSubAffixValue(row, sub.cnt, sub.step ?? 0),
          );
        }
        for (const [property, value] of expected) {
          expect(enka.get(property)).toBeCloseTo(value, 3);
        }
      }
    }
    expect(relics).toBe(48);
    expect(substats).toBe(184);
  });
});
