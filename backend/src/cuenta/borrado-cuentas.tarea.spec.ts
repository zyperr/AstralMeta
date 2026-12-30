import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { getMetadataArgsStorage } from 'typeorm';
import { EmailCode } from '../users/email-code.entity.js';
import { UserIdentity } from '../users/user-identity.entity.js';
import { BorradoCuentasTarea } from './borrado-cuentas.tarea.js';

function crear(borrarVencidas: ReturnType<typeof vi.fn>) {
  return new BorradoCuentasTarea({ borrarVencidas } as never);
}

beforeEach(() => {
  vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('BorradoCuentasTarea (R32)', () => {
  it('corre todos los días a las 03:00', () => {
    expect(
      Reflect.getMetadata(
        'SCHEDULE_CRON_OPTIONS',
        BorradoCuentasTarea.prototype.ejecutar,
      ),
    ).toEqual({ cronTime: '0 3 * * *', name: 'borrado-cuentas' });
  });

  it('purgar borra las cuentas con más de 14 días de gracia y registra cuántas', async () => {
    const borrarVencidas = vi.fn().mockResolvedValue(2);

    await expect(crear(borrarVencidas).purgar()).resolves.toBe(2);

    expect(borrarVencidas).toHaveBeenCalledWith(14);
    expect(Logger.prototype.log).toHaveBeenCalledWith(
      'Borrado diario: se borraron 2 cuentas vencidas.',
    );
  });

  it('también registra cuando no había ninguna', async () => {
    const borrarVencidas = vi.fn().mockResolvedValue(0);

    await crear(borrarVencidas).purgar();

    expect(Logger.prototype.log).toHaveBeenCalledWith(
      'Borrado diario: se borraron 0 cuentas vencidas.',
    );
  });

  it('si la base falla, la tarea programada lo registra sin datos y no rechaza', async () => {
    const borrarVencidas = vi
      .fn()
      .mockRejectedValue(
        Object.assign(new Error('detalle con datos'), { code: 'ECONNREFUSED' }),
      );

    await expect(crear(borrarVencidas).ejecutar()).resolves.toBeUndefined();

    expect(Logger.prototype.warn).toHaveBeenCalledWith(
      'Borrado diario: falló (ECONNREFUSED); se reintenta mañana.',
    );
    expect(
      JSON.stringify(vi.mocked(Logger.prototype.warn).mock.calls),
    ).not.toContain('detalle con datos');
  });

  it('ejecutar purga las cuentas vencidas', async () => {
    const borrarVencidas = vi.fn().mockResolvedValue(1);

    await crear(borrarVencidas).ejecutar();

    expect(borrarVencidas).toHaveBeenCalledWith(14);
  });

  it.each([
    ['user_identities', UserIdentity],
    ['email_codes', EmailCode],
  ])(
    'al borrar el usuario, %s se borra en cascada (lo comprueba migration:check)',
    (_tabla, entidad) => {
      const relacion = getMetadataArgsStorage().relations.find(
        (r) => r.target === entidad && r.propertyName === 'user',
      );
      expect(relacion?.options.onDelete).toBe('CASCADE');
    },
  );
});
