import type { EnkaCharacter } from '../enka/enka.types.js';
import type { PersonajeGuardado, RepoTx } from './player-characters.repo.js';
import { RELIC_SLOTS } from './player-characters.constants.js';

export interface ConflictoCrudo {
  manual: PersonajeGuardado;
  enka: EnkaCharacter;
}

type Comparable = Pick<
  EnkaCharacter,
  | 'level'
  | 'promotion'
  | 'eidolon'
  | 'enhanced_id'
  | 'traces'
  | 'light_cone_id'
  | 'light_cone_level'
  | 'light_cone_promotion'
  | 'light_cone_superimposition'
> & {
  relics: Pick<
    EnkaCharacter['relics'][number],
    'slot' | 'relic_id' | 'level' | 'main_affix_id' | 'sub_affixes'
  >[];
};

/** Forma canónica: el orden de trazas, reliquias y substats no cuenta. */
function canonico(p: Comparable): string {
  return JSON.stringify({
    level: p.level,
    promotion: p.promotion,
    eidolon: p.eidolon,
    enhanced_id: p.enhanced_id,
    traces: [...p.traces]
      .map((t) => [t.point_id, t.level])
      .sort((a, b) => a[0] - b[0]),
    cono: [
      p.light_cone_id,
      p.light_cone_level,
      p.light_cone_promotion,
      p.light_cone_superimposition,
    ],
    relics: [...p.relics]
      .sort((a, b) => RELIC_SLOTS.indexOf(a.slot) - RELIC_SLOTS.indexOf(b.slot))
      .map((r) => [
        r.slot,
        r.relic_id,
        r.level,
        r.main_affix_id,
        [...r.sub_affixes]
          .map((s) => [s.affix_id, s.count, s.steps])
          .sort((a, b) => a[0] - b[0]),
      ]),
  });
}

export const sonIguales = (a: Comparable, b: Comparable): boolean =>
  canonico(a) === canonico(b);

/**
 * Guarda los personajes de Enka dentro de la transacción (R10, R12, R33): los
 * nuevos o `enka` se reemplazan enteros con sus reliquias; los `manual` no se
 * tocan y, si difieren, salen como conflicto. Nunca borra personajes (R11).
 */
export async function aplicarPersonajes(
  tx: RepoTx,
  userId: string,
  personajes: EnkaCharacter[],
  ahora: Date,
): Promise<{ guardados: number; conflictos: ConflictoCrudo[] }> {
  let guardados = 0;
  const conflictos: ConflictoCrudo[] = [];
  for (const enka of personajes) {
    const previo = await tx.personaje(userId, enka.character_id);
    if (previo?.source === 'manual') {
      if (!sonIguales(previo, enka)) conflictos.push({ manual: previo, enka });
      continue;
    }
    await tx.reemplazarPorEnka(userId, enka, ahora);
    guardados += 1;
  }
  return { guardados, conflictos };
}
