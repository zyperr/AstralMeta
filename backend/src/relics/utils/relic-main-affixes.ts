import type {
  ApiProperty,
  ApiRelicMainAffixGroup,
} from '../../interfaces/api_interfaces/star-rail-api.interfaces.js';

export interface ParsedRelicMainAffix {
  group_id: number;
  affix_id: number;
  property: string;
  name: string;
  is_percent: boolean;
  base: number;
  step: number;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** Entero positivo a partir de un string o número; null si no lo es. */
function toPositiveInt(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
    const id = parseInt(value, 10);
    return id > 0 ? id : null;
  }
  return null;
}

/**
 * Convierte `relic_main_affixes.json` a filas de `relic_main_affixes`.
 * El nombre y si es porcentual salen de `properties.json`; si falta la
 * propiedad se usa el tipo como nombre y `is_percent` false. Lo inválido
 * se omite y queda en `skipped` con la etiqueta `grupo/afijo`.
 */
export function parseRelicMainAffixes(
  raw: unknown,
  properties: unknown,
): { rows: ParsedRelicMainAffix[]; skipped: string[] } {
  const rows: ParsedRelicMainAffix[] = [];
  const skipped: string[] = [];
  if (!isPlainObject(raw)) return { rows, skipped };

  const props = isPlainObject(properties)
    ? (properties as Record<string, Partial<ApiProperty> | undefined>)
    : {};

  for (const [groupKey, group] of Object.entries(raw)) {
    const groupId = toPositiveInt(
      (group as ApiRelicMainAffixGroup)?.id ?? groupKey,
    );
    const affixes = (group as ApiRelicMainAffixGroup | undefined)?.affixes;
    if (groupId === null || !isPlainObject(affixes)) {
      skipped.push(groupKey);
      continue;
    }

    for (const [affixKey, affix] of Object.entries(affixes)) {
      const label = `${groupKey}/${affixKey}`;
      const affixId = toPositiveInt(affix?.affix_id ?? affixKey);
      if (
        affixId === null ||
        typeof affix?.property !== 'string' ||
        affix.property === '' ||
        typeof affix.base !== 'number' ||
        !Number.isFinite(affix.base) ||
        typeof affix.step !== 'number' ||
        !Number.isFinite(affix.step)
      ) {
        skipped.push(label);
        continue;
      }

      const info = props[affix.property];
      rows.push({
        group_id: groupId,
        affix_id: affixId,
        property: affix.property,
        name:
          typeof info?.name === 'string' && info.name !== ''
            ? info.name
            : affix.property,
        is_percent: info?.percent === true,
        base: affix.base,
        step: affix.step,
      });
    }
  }

  rows.sort((a, b) => a.group_id - b.group_id || a.affix_id - b.affix_id);
  return { rows, skipped };
}
