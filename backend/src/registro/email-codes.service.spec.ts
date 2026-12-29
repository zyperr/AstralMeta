import { ConfigService } from '@nestjs/config';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EmailCodesService } from './email-codes.service.js';
import { CodigosEnMemoria } from './en-memoria.fake-spec.js';

const config = {
  get: (clave: string) => (clave === 'JWT_SECRET' ? 's'.repeat(32) : undefined),
} as unknown as ConfigService;

let repo: CodigosEnMemoria;
let servicio: EmailCodesService;
const USUARIO = '0b6e5f3e-6a54-4bb1-9c41-3f3cfc0f2f11';

beforeEach(() => {
  repo = new CodigosEnMemoria();
  servicio = new EmailCodesService(repo as never, config);
});

afterEach(() => vi.useRealTimers());

describe('EmailCodesService', () => {
  it('emite un código de 6 dígitos y guarda solo su hash (R2)', async () => {
    const codigo = await servicio.emitir(USUARIO, 'verify_email');

    expect(codigo).toMatch(/^\d{6}$/);
    expect(repo.filas).toHaveLength(1);
    expect(repo.filas[0].code_hash).not.toContain(codigo);
    expect(repo.filas[0].attempts).toBe(0);
  });

  it('el código correcto sirve una sola vez', async () => {
    const codigo = await servicio.emitir(USUARIO, 'verify_email');

    expect(await servicio.consumir(USUARIO, 'verify_email', codigo)).toBe(true);
    expect(await servicio.consumir(USUARIO, 'verify_email', codigo)).toBe(
      false,
    );
    expect(repo.filas).toHaveLength(0);
  });

  it('un código de un propósito no sirve para otro', async () => {
    const codigo = await servicio.emitir(USUARIO, 'verify_email');

    expect(await servicio.consumir(USUARIO, 'reset_password', codigo)).toBe(
      false,
    );
  });

  it('vence a los 15 minutos (R2)', async () => {
    vi.useFakeTimers({ now: new Date('2027-01-01T10:00:00Z') });
    const codigo = await servicio.emitir(USUARIO, 'verify_email');

    vi.setSystemTime(new Date('2027-01-01T10:15:00Z'));

    expect(await servicio.consumir(USUARIO, 'verify_email', codigo)).toBe(
      false,
    );
    expect(repo.filas).toHaveLength(0);
  });

  it('a los 14:59 todavía sirve', async () => {
    vi.useFakeTimers({ now: new Date('2027-01-01T10:00:00Z') });
    const codigo = await servicio.emitir(USUARIO, 'verify_email');

    vi.setSystemTime(new Date('2027-01-01T10:14:59Z'));

    expect(await servicio.consumir(USUARIO, 'verify_email', codigo)).toBe(true);
  });

  it('al quinto intento fallido se anula, aunque después llegue el correcto (R3)', async () => {
    const codigo = await servicio.emitir(USUARIO, 'verify_email');
    const otro = codigo === '000000' ? '111111' : '000000';

    for (let i = 1; i <= 4; i++) {
      expect(await servicio.consumir(USUARIO, 'verify_email', otro)).toBe(
        false,
      );
      expect(repo.filas[0].attempts).toBe(i);
    }
    expect(await servicio.consumir(USUARIO, 'verify_email', otro)).toBe(false);
    expect(repo.filas).toHaveLength(0);
    expect(await servicio.consumir(USUARIO, 'verify_email', codigo)).toBe(
      false,
    );
  });

  it('10 intentos fallidos en paralelo cuentan todos: el código se anula (R3, JD-A-001)', async () => {
    const codigo = await servicio.emitir(USUARIO, 'verify_email');
    const otro = codigo === '000000' ? '111111' : '000000';

    const resultados = await Promise.all(
      Array.from({ length: 10 }, () =>
        servicio.consumir(USUARIO, 'verify_email', otro),
      ),
    );

    expect(resultados).toEqual(Array(10).fill(false));
    expect(repo.filas).toHaveLength(0);
    expect(await servicio.consumir(USUARIO, 'verify_email', codigo)).toBe(
      false,
    );
  });

  it('el código correcto con la otra prueba fallida gasta el intento como uno incorrecto (R7)', async () => {
    const codigo = await servicio.emitir(USUARIO, 'verify_email');

    expect(
      await servicio.consumir(USUARIO, 'verify_email', codigo, false),
    ).toBe(false);
    expect(repo.filas[0].attempts).toBe(1);
    expect(await servicio.consumir(USUARIO, 'verify_email', codigo)).toBe(true);
  });

  it('al cuarto intento fallido, el correcto todavía sirve (R3)', async () => {
    const codigo = await servicio.emitir(USUARIO, 'verify_email');
    const otro = codigo === '000000' ? '111111' : '000000';
    for (let i = 0; i < 4; i++) {
      await servicio.consumir(USUARIO, 'verify_email', otro);
    }

    expect(await servicio.consumir(USUARIO, 'verify_email', codigo)).toBe(true);
    expect(repo.filas).toHaveLength(0);
  });

  it('un código nuevo anula el anterior (R4)', async () => {
    const primero = await servicio.emitir(USUARIO, 'verify_email');
    let segundo = await servicio.emitir(USUARIO, 'verify_email');
    while (segundo === primero) {
      segundo = await servicio.emitir(USUARIO, 'verify_email');
    }

    expect(await servicio.consumir(USUARIO, 'verify_email', primero)).toBe(
      false,
    );
    expect(await servicio.consumir(USUARIO, 'verify_email', segundo)).toBe(
      true,
    );
  });

  it('rechaza un código con otro formato sin contar intento', async () => {
    await servicio.emitir(USUARIO, 'verify_email');

    expect(await servicio.consumir(USUARIO, 'verify_email', '12a456')).toBe(
      false,
    );
    expect(repo.filas[0].attempts).toBe(0);
  });
});
