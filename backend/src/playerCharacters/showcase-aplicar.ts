import type { EnkaCharacter } from '../enka/enka.types.js';
import type { RepoTx } from './player-characters.repo.js';
import { RELIC_SLOTS } from './player-characters.constants.js';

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
 * Guarda los personajes de Enka dentro de la transacción (R10, R12, R33): Enka es la
 * fuente de verdad, así que todos se reemplazan enteros con sus reliquias y quedan
 * `enka`, también los `manual`. De estos, `reemplazados` lleva solo los que tenían una
 * build distinta; si era igual, solo cambia el origen. Nunca borra personajes (R11):
 * los que no llegan no se tocan.
 */
export async function aplicarPersonajes(
  tx: RepoTx,
  userId: string,
  personajes: EnkaCharacter[],
  ahora: Date,
): Promise<{ guardados: number; reemplazados: EnkaCharacter[] }> {
  const reemplazados: EnkaCharacter[] = [];
  for (const enka of personajes) {
    const previo = await tx.personaje(userId, enka.character_id);
    if (previo?.source === 'manual' && !sonIguales(previo, enka)) {
      reemplazados.push(enka);
    }
    await tx.reemplazarPorEnka(userId, enka, ahora);
  }
  return { guardados: personajes.length, reemplazados };
}
