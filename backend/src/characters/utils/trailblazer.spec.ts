import { dedupeTrailblazers } from './trailblazer.js';

const make = (id: number, path: string, element: string, name = '{NICKNAME}') => ({
  id,
  name,
  path,
  element,
  icon: `icon/character/${id}.png`,
  preview: `image/character_preview/${id}.png`,
  portrait: `image/character_portrait/${id}.png`,
});

const seele = make(1102, 'Hunt', 'Quantum', 'Seele');

const trailblazers = [
  make(8001, 'Warrior', 'Physical'),
  make(8002, 'Warrior', 'Physical'),
  make(8003, 'Knight', 'Fire'),
  make(8004, 'Knight', 'Fire'),
  make(8005, 'Shaman', 'Imaginary'),
  make(8006, 'Shaman', 'Imaginary'),
  make(8007, 'Memory', 'Ice'),
  make(8008, 'Memory', 'Ice'),
  make(8009, 'Elation', 'Thunder'),
  make(8010, 'Elation', 'Thunder'),
];

describe('dedupeTrailblazers', () => {
  it('unifica los 10 Trazacaminos en 5 y conserva a Seele', () => {
    const { characters, removedIds } = dedupeTrailblazers([seele, ...trailblazers]);
    expect(characters.map((c) => c.id)).toEqual([1102, 8001, 8003, 8005, 8007, 8009]);
    expect(removedIds).toEqual([8002, 8004, 8006, 8008, 8010]);
  });

  it('el principal recibe las imágenes del par como alt_*', () => {
    const { characters } = dedupeTrailblazers(trailblazers);
    const main = characters.find((c) => c.id === 8001);
    expect(main?.alt_icon).toBe('icon/character/8002.png');
    expect(main?.alt_preview).toBe('image/character_preview/8002.png');
    expect(main?.alt_portrait).toBe('image/character_portrait/8002.png');
  });

  it('los personajes normales quedan con alt_* null', () => {
    const { characters } = dedupeTrailblazers([seele, ...trailblazers]);
    const s = characters.find((c) => c.id === 1102);
    expect(s?.alt_icon).toBeNull();
    expect(s?.alt_preview).toBeNull();
    expect(s?.alt_portrait).toBeNull();
  });

  it('un Trazacaminos solo en su grupo queda con alt null', () => {
    const { characters, removedIds } = dedupeTrailblazers([make(8011, 'Foo', 'Wind')]);
    expect(removedIds).toEqual([]);
    expect(characters[0].alt_icon).toBeNull();
    expect(characters[0].alt_portrait).toBeNull();
  });

  it('gana el id impar aunque venga después del par en la lista', () => {
    const { characters, removedIds } = dedupeTrailblazers([
      make(8002, 'Warrior', 'Physical'),
      make(8001, 'Warrior', 'Physical'),
    ]);
    expect(characters.map((c) => c.id)).toEqual([8001]);
    expect(characters[0].alt_icon).toBe('icon/character/8002.png');
    expect(removedIds).toEqual([8002]);
  });
});
