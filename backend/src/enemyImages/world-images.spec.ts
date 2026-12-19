import {
  WORLD_IMAGE_FOLDER,
  worldNumberFromAssetName,
  worldPublicId,
} from './world-images.js';

describe('worldPublicId', () => {
  it('arma el public_id dentro de la carpeta de mundos', () => {
    expect(WORLD_IMAGE_FOLDER).toBe('astralmeta/simulated-universe');
    expect(worldPublicId(3)).toBe('astralmeta/simulated-universe/world-3');
  });
});

describe('worldNumberFromAssetName', () => {
  it('lee el número con o sin sufijo y con o sin carpeta', () => {
    expect(worldNumberFromAssetName('world-3')).toBe(3);
    expect(worldNumberFromAssetName('world-3_ab12cd')).toBe(3);
    expect(
      worldNumberFromAssetName('astralmeta/simulated-universe/world-9'),
    ).toBe(9);
    expect(worldNumberFromAssetName('World-5')).toBe(5);
    expect(
      worldNumberFromAssetName('astralmeta/simulated-universe/World-12_x9'),
    ).toBe(12);
  });

  it('devuelve null si el nombre no es de un mundo', () => {
    expect(worldNumberFromAssetName('portada')).toBeNull();
    expect(worldNumberFromAssetName('world-')).toBeNull();
    expect(worldNumberFromAssetName('mi-world-3')).toBeNull();
    expect(worldNumberFromAssetName('')).toBeNull();
    expect(
      worldNumberFromAssetName('astralmeta/simulated-universe/otra-cosa'),
    ).toBeNull();
  });
});
