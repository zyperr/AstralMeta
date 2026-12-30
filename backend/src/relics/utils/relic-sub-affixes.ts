import type {
  ApiProperty,
  ApiRelicSubAffixGroup,
} from '../../interfaces/api_interfaces/star-rail-api.interfaces.js';

export interface ParsedRelicSubAffix {
  group_id: number;
  affix_id: number;
  // Sin el sufijo `Base`: así nombra Enka la propiedad (`CriticalChance`).
  property: string;
  name: string;
  is_percent: boolean;
  base: number;
  step: number;
  // Máximo de pasos que suma cada mejora (de 0 a `step_num`).
  step_num: number;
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

/** `CriticalChanceBase` -> `CriticalChance`. */
export function stripBaseSuffix(property: string): string {
  return property.endsWith('Base') && property.length > 4
    ? property.slice(0, -4)
    : property;
}

/**
 * Convierte `relic_sub_affixes.json` a filas de `relic_sub_affixes`.
 * El nombre y si es porcentual salen de `properties.json` (por la propiedad
 * original, con `Base`); la propiedad se guarda sin ese sufijo. Lo inválido
 * se omite y queda en `skipped` con la etiqueta `grupo/afijo` (o `grupo`).
 */
export function parseRelicSubAffixes(
  raw: unknown,
  properties: unknown,
): { rows: ParsedRelicSubAffix[]; skipped: string[] } {
  const rows: ParsedRelicSubAffix[] = [];
  const skipped: string[] = [];
  if (!isPlainObject(raw)) return { rows, skipped };

  const props = isPlainObject(properties)
    ? (properties as Record<string, Partial<ApiProperty> | undefined>)
    : {};

  for (const [groupKey, group] of Object.entries(raw)) {
    const groupId = toPositiveInt(
      (group as ApiRelicSubAffixGroup)?.id ?? groupKey,
    );
    const affixes = (group as ApiRelicSubAffixGroup | undefined)?.affixes;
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
        !Number.isFinite(affix.step) ||
        !Number.isInteger(affix.step_num) ||
        affix.step_num < 1
      ) {
        skipped.push(label);
        continue;
      }

      const property = stripBaseSuffix(affix.property);
      const info = props[affix.property] ?? props[property];
      rows.push({
        group_id: groupId,
        affix_id: affixId,
        property,
        name:
          typeof info?.name === 'string' && info.name !== ''
            ? info.name
            : property,
        is_percent: info?.percent === true,
        base: affix.base,
        step: affix.step,
        step_num: affix.step_num,
      });
    }
  }

  rows.sort((a, b) => a.group_id - b.group_id || a.affix_id - b.affix_id);
  return { rows, skipped };
}

/** Valor de un substat: `base × cantidad + paso × mejoras`. */
export function relicSubAffixValue(
  affix: { base: number; step: number },
  count: number,
  steps: number,
): number {
  return affix.base * count + affix.step * steps;
}
