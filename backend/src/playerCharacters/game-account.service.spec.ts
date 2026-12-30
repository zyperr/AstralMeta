import { generarCodigo, firmaContiene } from './game-account.service.js';
import { reglaConsultaEnka, reglaVinculoUid } from '../registro/limites.js';

describe('generarCodigo (R3)', () => {
  it('es AM- y 6 caracteres sin letras ni números confundibles', () => {
    for (let i = 0; i < 500; i += 1) {
      expect(generarCodigo()).toMatch(/^AM-[2-9A-HJKMNP-Z]{6}$/);
    }
  });

  it('no se repite entre llamadas seguidas', () => {
    expect(new Set(Array.from({ length: 50 }, generarCodigo)).size).toBe(50);
  });
});

describe('firmaContiene (R5)', () => {
  const codigo = 'AM-7K4P2X';

  it.each([
    ['exacta', 'AM-7K4P2X'],
    ['en minúsculas', 'am-7k4p2x'],
    ['con espacios', ' AM - 7K4 P2X '],
    ['con saltos de línea y tabulaciones', 'AM-7K4\n\tP2X'],
    ['con etiquetas de color', '<color=#ff0000>AM-7K4</color>P2X'],
    ['con etiquetas dentro del código', 'A<b>M</b>-7K4P<i>2</i>X'],
    ['con un emoticón que parece etiqueta', '<3 AM-7K4P2X >_<'],
    ['entre signos < y >', '<AM-7K4P2X>'],
    ['con caracteres invisibles', 'AM-7K\u200b4P2X\ufeff'],
    ['entre otro texto', 'Mi firma: <u>am-7k4p2x</u> ¡hola!'],
  ])('acepta %s', (_n, firma) => {
    expect(firmaContiene(firma, codigo)).toBe(true);
  });

  it.each([
    ['sin firma', null],
    ['vacía', ''],
    ['un carácter distinto', 'AM-7K4P2Y'],
    ['un carácter menos', 'AM-7K4P2'],
    ['un carácter de más en el medio', 'AM-7K4XP2X'],
    ['dos caracteres cambiados de lugar', 'AM-7K4PX2'],
    ['otro código', 'AM-ZZZZZZ'],
    ['solo el prefijo', 'AM-'],
    ['partido por texto que no es una etiqueta', 'AM-7K<3>4P2X'],
  ])('rechaza %s', (_n, firma) => {
    expect(firmaContiene(firma, codigo)).toBe(false);
  });
});

describe('reglas de límite de Enka', () => {
  it('vínculos: 10 por hora por usuario', () => {
    expect(reglaVinculoUid('u1')).toEqual([
      { clave: 'rl:enka:vinculo:u1', limite: 10, ventanaSegundos: 3600 },
    ]);
  });

  it('consultas: 1 por minuto por UID', () => {
    expect(reglaConsultaEnka('700000001')).toEqual([
      { clave: 'rl:enka:uid:700000001', limite: 1, ventanaSegundos: 60 },
    ]);
  });
});
