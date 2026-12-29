import { describe, expect, it } from 'vitest';
import { buildUsesEnergyMap } from './uses-energy.js';

describe('buildUsesEnergyMap', () => {
    it('es true si alguna habilidad con datos da energía', () => {
        const map = buildUsesEnergyMap([1], [{ character_id: 1, known: 4, gains: 2 }]);
        expect(map.get(1)).toBe(true);
    });

    it('es false con datos de combate y ninguna habilidad que dé energía', () => {
        const map = buildUsesEnergyMap([1], [{ character_id: 1, known: '4', gains: '0' }]);
        expect(map.get(1)).toBe(false);
    });

    it('es true sin datos de combate o sin habilidades', () => {
        const map = buildUsesEnergyMap(
            [1, 2],
            [{ character_id: 1, known: 0, gains: 0 }]
        );
        expect(map.get(1)).toBe(true);
        expect(map.get(2)).toBe(true);
    });
});
