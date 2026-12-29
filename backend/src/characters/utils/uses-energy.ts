/** Agregado de las habilidades de un personaje (una fila por personaje). */
export interface EnergyRow {
    character_id: number | string;
    /** Habilidades con datos de combate conocidos (break_main no nulo). */
    known: number | string;
    /** Habilidades con datos de combate conocidos que dan energía (> 0). */
    gains: number | string;
}

/**
 * Misma regla que usesEnergy() de la web: falso solo si hay datos de combate conocidos
 * y ninguna habilidad da energía; sin datos de combate se supone energía.
 */
export function buildUsesEnergyMap(ids: number[], rows: EnergyRow[]): Map<number, boolean> {
    const byId = new Map(rows.map((row) => [Number(row.character_id), row]));
    return new Map(
        ids.map((id) => {
            const row = byId.get(id);
            return [id, !row || Number(row.known) === 0 || Number(row.gains) > 0];
        })
    );
}
