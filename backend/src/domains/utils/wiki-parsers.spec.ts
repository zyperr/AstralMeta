import {
  buildDomainLocationIndex,
  buildEnemyImageIndex,
  buildTranslationMap,
  cleanGameText,
  cleanWikiText,
  collectPlaceNameHashes,
  domainShortName,
  normalizeName,
  parseInfobox,
  scaledImageUrl,
  translatePlace,
  wikiDomainKey,
  wikiFileKey,
} from './wiki-parsers.js';

const DOMAIN_PAGE = `{{Domain Infobox
|title        = Path of Gelid Wind
|image        = Cavern of Corrosion - Path of Gelid Wind.png
|type         = Cavern of Corrosion
|mechanism    = {{Color|Physical}} DMG dealt by allies increases by 75%
|world        = Herta Space Station
|area         = Storage Zone
|requiredEL   = 1/2/3/4/5/6
}}
'''Path of Gelid Wind''' es un dominio.`;

describe('parseInfobox', () => {
  it('lee los parámetros y respeta plantillas anidadas', () => {
    const infobox = parseInfobox(DOMAIN_PAGE, 'Domain Infobox');
    expect(infobox).toEqual({
      title: 'Path of Gelid Wind',
      image: 'Cavern of Corrosion - Path of Gelid Wind.png',
      type: 'Cavern of Corrosion',
      mechanism: '{{Color|Physical}} DMG dealt by allies increases by 75%',
      world: 'Herta Space Station',
      area: 'Storage Zone',
      requiredEL: '1/2/3/4/5/6',
    });
  });

  it('ignora el | dentro de enlaces y conserva los = del valor', () => {
    const infobox = parseInfobox(
      '{{Domain Infobox|area = [[Alchemy Commission|La Comisión]]|note = a=b}}',
      'Domain Infobox',
    );
    expect(infobox).toEqual({ area: '[[Alchemy Commission|La Comisión]]', note: 'a=b' });
  });

  it('ignora mayúsculas, espacios y guiones bajos del nombre de la plantilla', () => {
    const wikitext = '{{enemy_infobox\n|image    = Enemy Vagrant.png\n|tier     = Normal\n|weakness = Fire;Ice;Imaginary\n}}';
    expect(parseInfobox(wikitext, 'Enemy Infobox')).toEqual({
      image: 'Enemy Vagrant.png',
      tier: 'Normal',
      weakness: 'Fire;Ice;Imaginary',
    });
  });

  it('encuentra la plantilla aunque haya otras antes', () => {
    const wikitext = '{{Stub}}\n{{Other|a=1}}\n{{Enemy Infobox|image=X.png}}';
    expect(parseInfobox(wikitext, 'Enemy Infobox')).toEqual({ image: 'X.png' });
  });

  it('devuelve null si no hay plantilla o no cierra', () => {
    expect(parseInfobox('Sin plantillas', 'Domain Infobox')).toBeNull();
    expect(parseInfobox('{{Domain Infobox|world=X', 'Domain Infobox')).toBeNull();
    expect(parseInfobox('{{Domain Infobox2|world=X}}', 'Domain Infobox')).toBeNull();
  });
});

describe('cleanWikiText', () => {
  it('resuelve enlaces, quita etiquetas y colapsa espacios', () => {
    expect(cleanWikiText('[[A|B]]')).toBe('B');
    expect(cleanWikiText('[[Herta Space Station]]')).toBe('Herta Space Station');
    expect(cleanWikiText('Zona<br />  de   [[X|prueba]]')).toBe('Zona de prueba');
  });
});

describe('normalizeName', () => {
  it('unifica comillas, NBSP, etiquetas y mayúsculas', () => {
    expect(normalizeName('  Destruction’s\u00a0 Beginning ')).toBe("destruction's beginning");
    expect(normalizeName('“Hola” <i>Mundo</i>')).toBe('"hola" mundo');
  });
});

describe('domainShortName', () => {
  it('toma lo que sigue al primer ": "', () => {
    expect(domainShortName('Calyx (Golden): Bud of Memories')).toBe('Bud of Memories');
    expect(domainShortName("Echo of War: Destruction's Beginning")).toBe("Destruction's Beginning");
    expect(domainShortName('Path of Gelid Wind')).toBe('Path of Gelid Wind');
  });
});

describe('wikiDomainKey', () => {
  it('usa el title del infobox si existe', () => {
    expect(wikiDomainKey('Cavern: otra cosa', { title: 'Path of Gelid Wind' })).toBe(
      'path of gelid wind',
    );
  });

  it('sin title usa el nombre corto sin el paréntesis final', () => {
    expect(wikiDomainKey('Calyx (Golden): Bud of Memories (Storage Zone)', {})).toBe(
      'bud of memories',
    );
    expect(wikiDomainKey('Calyx (Golden): Bud of Memories', null)).toBe('bud of memories');
  });

  it('soporta paréntesis anidados', () => {
    expect(
      wikiDomainKey('Calyx (Crimson): Bud of Abundance (The Reverie (Dreamscape))', null),
    ).toBe('bud of abundance');
  });
});

describe('buildDomainLocationIndex', () => {
  it('agrupa por clave, sin duplicados y sin páginas sin infobox', () => {
    const page = (world: string, area: string, title = '') =>
      `{{Domain Infobox\n${title ? `|title = ${title}\n` : ''}|world = ${world}\n|area = ${area}\n}}`;
    const pages = new Map<string, string>([
      ['Calyx (Golden): Bud of Memories', 'Página general sin infobox'],
      ['Calyx (Golden): Bud of Memories (Storage Zone)', page('Herta Space Station', 'Storage Zone')],
      ['Calyx (Golden): Bud of Memories (Storage Zone 2)', page('Herta Space Station', 'Storage Zone')],
      [
        'Calyx (Golden): Bud of Memories (Alchemy)',
        page('[[Jarilo-VI]]', '[[Alchemy Commission (Location)|Alchemy Commission (Location)]]'),
      ],
      [
        'Calyx (Crimson): Bud of Abundance (The Reverie (Dreamscape))',
        page('Penacony', 'The Reverie (Dreamscape)'),
      ],
      ['Cavern: Path of Gelid Wind', page('Herta Space Station', 'Storage Zone', 'Path of Gelid Wind')],
      ['Sin area', '{{Domain Infobox|world = X}}'],
    ]);

    const index = buildDomainLocationIndex(pages);
    expect(index.get('bud of memories')).toEqual([
      { world: 'Herta Space Station', area: 'Storage Zone' },
      { world: 'Jarilo-VI', area: 'Alchemy Commission' },
    ]);
    expect(index.get('bud of abundance')).toEqual([
      { world: 'Penacony', area: 'The Reverie (Dreamscape)' },
    ]);
    expect(index.get('path of gelid wind')).toEqual([
      { world: 'Herta Space Station', area: 'Storage Zone' },
    ]);
    expect(index.size).toBe(3);
  });
});

describe('buildEnemyImageIndex', () => {
  it('indexa por título normalizado y también sin el paréntesis final', () => {
    const page = (image: string) => `{{Enemy Infobox\n|image = ${image}\n}}`;
    const pages = new Map<string, string>([
      ['Vagrant', page('Enemy Vagrant.png')],
      ['Mara-Struck Soldier (Enemy)', page('Enemy Soldier A.png')],
      ['Mara-Struck Soldier', page('Enemy Soldier B.png')],
      ['Silvermane Guard (Elite)', page('Enemy Guard.png')],
      ['Sin imagen', '{{Enemy Infobox|tier = Normal}}'],
      ['Sin infobox', 'Texto'],
    ]);
    const index = buildEnemyImageIndex(pages);
    expect(index.get('vagrant')).toBe('Enemy Vagrant.png');
    // La clave exacta no se pisa por la versión sin paréntesis.
    expect(index.get('mara-struck soldier')).toBe('Enemy Soldier B.png');
    expect(index.get('mara-struck soldier (enemy)')).toBe('Enemy Soldier A.png');
    expect(index.get('silvermane guard')).toBe('Enemy Guard.png');
    expect(index.has('sin imagen')).toBe(false);
  });
});

describe('wikiFileKey', () => {
  it('reemplaza guiones bajos y pone la primera letra en mayúscula', () => {
    expect(wikiFileKey('enemy_Vagrant.png')).toBe('Enemy Vagrant.png');
    expect(wikiFileKey('File:Enemy  Vagrant.png')).toBe('Enemy Vagrant.png');
  });
});

describe('scaledImageUrl', () => {
  const original =
    'https://static.wikia.nocookie.net/houkai-star-rail/images/5/51/Enemy_Vagrant.png/revision/latest?cb=20260725083546';
  const scaled =
    'https://static.wikia.nocookie.net/houkai-star-rail/images/5/51/Enemy_Vagrant.png/revision/latest/scale-to-width-down/256?cb=20260725083546';

  it('inserta el ancho conservando la query', () => {
    expect(scaledImageUrl(original)).toBe(scaled);
    expect(scaledImageUrl(original, 128)).toContain('/scale-to-width-down/128?cb=');
  });

  it('es idempotente', () => {
    expect(scaledImageUrl(scaled)).toBe(scaled);
  });

  it('deja igual una URL sin /revision/latest', () => {
    expect(scaledImageUrl('https://x.test/a.png')).toBe('https://x.test/a.png');
  });
});

describe('traducciones', () => {
  it('descarta los EN con dos ES distintos y acepta repeticiones iguales', () => {
    const map = buildTranslationMap([
      { en: 'Penacony', es: 'Colonipenal' },
      { en: 'Penacony', es: 'Colonipenal' },
      { en: 'Dreamscape', es: 'Mundo onírico' },
      { en: 'Dreamscape', es: 'Paisaje de sueños' },
    ]);
    expect(map.get('penacony')).toBe('Colonipenal');
    expect(map.has('dreamscape')).toBe(false);
  });

  it('translatePlace traduce, prueba sin sufijo y cae al inglés', () => {
    const map = buildTranslationMap([
      { en: 'Alchemy Commission', es: 'Comisión de Alquimia' },
      { en: 'The Xianzhou Luofu', es: 'El Luofu de Xianzhou' },
    ]);
    expect(translatePlace('The Xianzhou Luofu', map)).toBe('El Luofu de Xianzhou');
    expect(translatePlace('Alchemy Commission (Location)', map)).toBe('Comisión de Alquimia');
    expect(translatePlace('Alchemy Commission (Area)', map)).toBe('Comisión de Alquimia');
    expect(translatePlace('Zona Inventada', map)).toBe('Zona Inventada');
  });
});

describe('cleanGameText', () => {
  it('quita etiquetas del juego', () => {
    expect(cleanGameText('<unbreak>Penacony</unbreak>')).toBe('Penacony');
  });
});

describe('collectPlaceNameHashes', () => {
  it('junta los hashes de mundos y zonas sin repetir ni incluir filas sin hash', () => {
    const hashes = collectPlaceNameHashes(
      [{ WorldName: { Hash: '111' } }, { WorldName: { Hash: '222' } }, {}],
      [{ PlaneName: { Hash: '222' } }, { PlaneName: { Hash: '333' } }, { PlaneName: {} }],
    );
    expect(hashes.sort()).toEqual(['111', '222', '333']);
    expect(collectPlaceNameHashes(null, undefined)).toEqual([]);
  });
});
