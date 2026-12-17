import { STAR_RAIL_RES_BASE_URL, toStarRailResUrl } from './star-rail-res.js';

describe('toStarRailResUrl', () => {
  it('antepone la base a una ruta relativa', () => {
    expect(toStarRailResUrl('icon/item/2.png')).toBe(`${STAR_RAIL_RES_BASE_URL}icon/item/2.png`);
  });

  it('quita la barra inicial para no duplicarla', () => {
    expect(toStarRailResUrl('/icon/item/2.png')).toBe(`${STAR_RAIL_RES_BASE_URL}icon/item/2.png`);
  });

  it('no toca una URL ya completa', () => {
    const full = `${STAR_RAIL_RES_BASE_URL}icon/item/2.png`;
    expect(toStarRailResUrl(full)).toBe(full);
    expect(toStarRailResUrl('http://ejemplo.com/a.png')).toBe('http://ejemplo.com/a.png');
  });

  it('aplicarla dos veces da lo mismo', () => {
    const once = toStarRailResUrl('/icon/item/2.png');
    expect(toStarRailResUrl(once)).toBe(once);
  });

  it('devuelve null para vacío, solo espacios, null o undefined', () => {
    expect(toStarRailResUrl('')).toBeNull();
    expect(toStarRailResUrl('   ')).toBeNull();
    expect(toStarRailResUrl(null)).toBeNull();
    expect(toStarRailResUrl(undefined)).toBeNull();
  });
});
