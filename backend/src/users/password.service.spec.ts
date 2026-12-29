import { BadRequestException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import { describe, expect, it, vi } from 'vitest';
import { PasswordService } from './password.service.js';

const service = new PasswordService();

describe('PasswordService.hash', () => {
  it('genera un hash bcrypt de costo 12', async () => {
    const hash = await service.hash('a'.repeat(12));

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
    await expect(service.hash('ñ'.repeat(36))).resolves.toMatch(/^\$2b\$/);
  });

  it('rechaza 73 bytes aunque tenga menos de 72 caracteres', async () => {
    const call = service.hash(`${'ñ'.repeat(36)}a`);

    await expect(call).rejects.toThrow(BadRequestException);
    await expect(call).rejects.toThrow('72 bytes');
  });

  it('no recorta los espacios externos', async () => {
    const hash = await service.hash('  contraseña larga  ');

    await expect(service.verify('  contraseña larga  ', hash)).resolves.toBe(
      true,
    );
    await expect(service.verify('contraseña larga', hash)).resolves.toBe(false);
  });
});

describe('PasswordService.verify', () => {
  it('devuelve false con más de 72 bytes, pero ejecuta bcrypt.compare', async () => {
    const password = 'a'.repeat(72);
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
    expect(() => service.validar('ñ'.repeat(36))).not.toThrow();
    expect(hash).not.toHaveBeenCalled();
    hash.mockRestore();
  });
});
