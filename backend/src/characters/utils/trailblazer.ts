export const TRAILBLAZER_NAME_MARKER = '{NICKNAME}';

interface TrailblazerBase {
  id: number;
  name: string;
  path: string;
  element: string;
  icon: string;
  preview: string;
  portrait: string;
}

export type WithAltImages<T> = T & {
  alt_icon: string | null;
  alt_preview: string | null;
  alt_portrait: string | null;
};

/**
 * Unifica los pares masculino/femenino del Trazacaminos en un solo registro
 * (el de id impar más bajo) y guarda las imágenes del otro como alt_*.
 */
export function dedupeTrailblazers<T extends TrailblazerBase>(
  chars: T[],
): { characters: WithAltImages<T>[]; removedIds: number[] } {
  const groups = new Map<string, T[]>();
  for (const char of chars) {
    if (!char.name.includes(TRAILBLAZER_NAME_MARKER)) continue;
    const key = `${char.path}|${char.element}`;
    const group = groups.get(key);
    if (group) group.push(char);
    else groups.set(key, [char]);
  }

  const alts = new Map<number, T | null>();
  const removed = new Set<number>();
  for (const group of groups.values()) {
    const sorted = [...group].sort((a, b) => a.id - b.id);
    const main = sorted.find((c) => c.id % 2 === 1) ?? sorted[0];
    const others = sorted.filter((c) => c !== main);
    alts.set(main.id, others[0] ?? null);
    for (const other of others) removed.add(other.id);
  }

  const characters: WithAltImages<T>[] = [];
  for (const char of chars) {
    if (removed.has(char.id)) continue;
    const alt = alts.get(char.id) ?? null;
    characters.push({
      ...char,
      alt_icon: alt?.icon ?? null,
      alt_preview: alt?.preview ?? null,
      alt_portrait: alt?.portrait ?? null,
    });
  }

  return {
    characters,
    removedIds: [...removed].sort((a, b) => a - b),
  };
}
