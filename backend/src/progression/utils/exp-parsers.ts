import type {
  DimbreathAvatarExpItemRow,
  DimbreathExpTypeRow,
} from '../../interfaces/api_interfaces/dimbreath.interfaces.js';

export interface ParsedExpLevel {
  type_id: number;
  level: number;
  exp: number | null;
}

export interface ParsedExpItem {
  item_id: number;
  exp: number;
  type_id: number;
}

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

/**
 * Convierte las filas de ExpType.json. Descarta las que no tengan TypeID/Level numéricos,
 * deja `exp` en null si falta (último nivel) y deduplica por (type_id, level).
 * Devuelve null si la entrada no es un array (descarga o formato inválido).
 */
export function parseExpTypeRows(rows: unknown): ParsedExpLevel[] | null {
  if (!Array.isArray(rows)) return null;

  const byKey = new Map<string, ParsedExpLevel>();
  for (const row of rows as Partial<DimbreathExpTypeRow>[]) {
    if (!row || !isNumber(row.TypeID) || !isNumber(row.Level)) continue;
    byKey.set(`${row.TypeID}:${row.Level}`, {
      type_id: row.TypeID,
      level: row.Level,
      exp: isNumber(row.Exp) ? row.Exp : null,
    });
  }
  return [...byKey.values()];
}

/**
 * Convierte las filas de AvatarExpItemConfig.json (libros de EXP). Descarta las que no
 * tengan ItemID/Exp numéricos. Devuelve null si la entrada no es un array.
 */
export function parseAvatarExpItems(
  rows: unknown,
  typeId = 1,
): ParsedExpItem[] | null {
  if (!Array.isArray(rows)) return null;

  const byItem = new Map<number, ParsedExpItem>();
  for (const row of rows as Partial<DimbreathAvatarExpItemRow>[]) {
    if (!row || !isNumber(row.ItemID) || !isNumber(row.Exp)) continue;
    byItem.set(row.ItemID, { item_id: row.ItemID, exp: row.Exp, type_id: typeId });
  }
  return [...byItem.values()];
}
