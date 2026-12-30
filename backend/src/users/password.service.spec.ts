import { BadRequestException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { describe, expect, it, vi } from 'vitest';
import { PasswordService } from './password.service.js';

const service = new PasswordService();

describe('PasswordService.hash', () => {
  it('genera un hash bcrypt de costo 12', async () => {
    const hash = await service.hash('Clave-larga1');

    expect(hash).toMatch(/^\$2b\$12\$/);
  });

  it('rechaza 11 caracteres sin repetir la contraseña en el mensaje', async () => {
    const password = 'corta-11-ch';

    const call = service.hash(password);

    await expect(call).rejects.toThrow(BadRequestException);
    await expect(call).rejects.toThrow('al menos 12 caracteres');
    await expect(call).rejects.not.toThrow(password);
  });

  it('cuenta caracteres por puntos de código, no por unidades UTF-16', async () => {
    await expect(service.hash('😀'.repeat(11))).rejects.toThrow(
      BadRequestException,
    );
  });

  it('acepta 72 bytes con caracteres multibyte', async () => {
    await expect(service.hash(`A1-${'ñ'.repeat(34)}b`)).resolves.toMatch(/^\$2b\$/);
  });

  it('rechaza 73 bytes aunque tenga menos de 72 caracteres', async () => {
    const call = service.hash(`${'ñ'.repeat(36)}a`);

    await expect(call).rejects.toThrow(BadRequestException);
    await expect(call).rejects.toThrow('72 bytes');
  });

  it('no recorta los espacios externos', async () => {
    const hash = await service.hash('  Contraseña-larga 1  ');

    await expect(service.verify('  Contraseña-larga 1  ', hash)).resolves.toBe(
      true,
    );
    await expect(service.verify('Contraseña-larga 1', hash)).resolves.toBe(false);
  });
});

describe('PasswordService.verify', () => {
  it('devuelve false con más de 72 bytes, pero ejecuta bcrypt.compare', async () => {
    const password = `A1-${'a'.repeat(69)}`;
    const hash = await service.hash(password);
    const compare = vi.spyOn(bcrypt, 'compare');

    await expect(service.verify(`${password}extra`, hash)).resolves.toBe(false);
    expect(compare).toHaveBeenCalledTimes(1);
    compare.mockRestore();
  });
});

describe('PasswordService.validar', () => {
  it('aplica las mismas reglas que hash sin ejecutar bcrypt', () => {
    const hash = vi.spyOn(bcrypt, 'hash');

    expect(() => service.validar('corta-11-ch')).toThrow(
      'La contraseña debe tener al menos 12 caracteres',
    );
    expect(() => service.validar(`${'ñ'.repeat(36)}a`)).toThrow(
      'La contraseña no puede superar los 72 bytes (los acentos y los emojis ocupan más de uno)',
    );
    expect(() => service.validar(`A1-${'ñ'.repeat(34)}b`)).not.toThrow();
    expect(hash).not.toHaveBeenCalled();
    hash.mockRestore();
  });
});

describe('PasswordService.validar (composición)', () => {
  it.each([
    ['clave-larga-1', 'una mayúscula'],
    ['Clave-larga-a', 'un número'],
    ['ClaveLarga123', 'un carácter especial'],
    // Ni el espacio ni la tilde de una letra cuentan como carácter especial.
    ['Clave Larga 123', 'un carácter especial'],
    ['Cla\u0301veLarga123', 'un carácter especial'],
    ['clave-larga-a', 'una mayúscula y un número'],
    ['clavelargaaaa', 'una mayúscula, un número y un carácter especial'],
  ])('%s: falta %s', (password, falta) => {
    expect(() => service.validar(password)).toThrow(
      new BadRequestException(`A la contraseña le falta ${falta}`),
    );
  });

  it.each(['Clave-larga1', 'Ñandú.volador.7', 'Clavelarga12😀'])(
    'acepta %s',
    (password) => {
      expect(() => service.validar(password)).not.toThrow();
    },
  );

  it('una contraseña anterior a la regla sigue sirviendo para ingresar', async () => {
    const hash = await bcrypt.hash('una clave vieja', 4);

    await expect(service.verify('una clave vieja', hash)).resolves.toBe(true);
  });
});
