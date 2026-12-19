import {
  buildEnemySpriteIndex,
  isCloudinaryUrl,
  manualEnemyId,
  spriteDownloadUrl,
  spritePublicId,
  SPRITE_BASE_URL,
} from './enemy-sprites.js';

describe('buildEnemySpriteIndex', () => {
  it('ordena figura y luego icono, usando solo el nombre de archivo', () => {
    const index = buildEnemySpriteIndex([
      {
        MonsterTemplateID: 1002011,
        ImagePath: 'SpriteOutput/MonsterFigure/Monster_1002011.png',
        IconPath: 'SpriteOutput/MosterIcon/Monster_1002011.png',
      },
    ]);
    expect(index.get(1002011)).toEqual([
      { kind: 'figure', file: 'Monster_1002011.png' },
      { kind: 'icon', file: 'Monster_1002011.png' },
    ]);
  });

  it('descarta Monster_Unknown.png y rutas vacías o no string', () => {
    const index = buildEnemySpriteIndex([
      {
        MonsterTemplateID: 1,
        ImagePath: 'SpriteOutput/MonsterFigure/Monster_Unknown.png',
        IconPath: 'SpriteOutput/MosterIcon/Monster_1.png',
      },
      {
        MonsterTemplateID: 2,
        ImagePath: '',
        IconPath: 'SpriteOutput/MosterIcon/Monster_Unknown.png',
      },
      { MonsterTemplateID: 3, ImagePath: 5, IconPath: null },
    ]);
    expect(index.get(1)).toEqual([{ kind: 'icon', file: 'Monster_1.png' }]);
    expect(index.has(2)).toBe(false);
    expect(index.has(3)).toBe(false);
  });

  it('ignora filas inválidas y entradas que no son lista', () => {
    expect(buildEnemySpriteIndex(null).size).toBe(0);
    expect(buildEnemySpriteIndex({}).size).toBe(0);
    const index = buildEnemySpriteIndex([
      null,
      { ImagePath: 'a/Monster_9.png' },
      { MonsterTemplateID: '7', ImagePath: 'a/Monster_7.png' },
      { MonsterTemplateID: 8, ImagePath: 'a/../Mon ster?.png' },
    ]);
    expect(index.size).toBe(0);
  });
});

describe('spriteDownloadUrl y spritePublicId', () => {
  const figure = { kind: 'figure', file: 'Monster_1002011.png' } as const;
  const icon = { kind: 'icon', file: 'Monster_1002011.png' } as const;

  it('arma la URL de descarga según el tipo', () => {
    expect(spriteDownloadUrl(figure)).toBe(
      `${SPRITE_BASE_URL}/monsterfigure/Monster_1002011.png`,
    );
    expect(spriteDownloadUrl(icon)).toBe(
      `${SPRITE_BASE_URL}/mostericon/Monster_1002011.png`,
    );
  });

  it('arma el public_id sin extensión', () => {
    expect(spritePublicId(figure)).toBe('astralmeta/enemies/Monster_1002011');
    expect(spritePublicId(icon)).toBe(
      'astralmeta/enemies/icon/Monster_1002011',
    );
  });
});

describe('isCloudinaryUrl', () => {
  it('reconoce el host de entrega de Cloudinary', () => {
    expect(
      isCloudinaryUrl('https://res.cloudinary.com/demo/image/upload/x.png'),
    ).toBe(true);
    expect(isCloudinaryUrl('https://static.wikia.nocookie.net/x.png')).toBe(
      false,
    );
    expect(isCloudinaryUrl('https://evil.com/res.cloudinary.com/x.png')).toBe(
      false,
    );
    expect(isCloudinaryUrl('no es url')).toBe(false);
    expect(isCloudinaryUrl(null)).toBe(false);
  });
});

describe('manualEnemyId', () => {
  it('toma los dígitos iniciales del nombre', () => {
    expect(manualEnemyId('5022020')).toBe(5022020);
    expect(manualEnemyId('5022020_xyz')).toBe(5022020);
    expect(manualEnemyId('5022020.png')).toBe(5022020);
  });

  it('devuelve null si el nombre no empieza con dígitos', () => {
    expect(manualEnemyId('abc')).toBeNull();
    expect(manualEnemyId('portada_5022020')).toBeNull();
    expect(manualEnemyId('')).toBeNull();
  });
});
