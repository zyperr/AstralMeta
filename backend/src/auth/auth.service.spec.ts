import { randomUUID } from 'node:crypto';
import {
  ForbiddenException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { RedisService } from '../redis/redis.service.js';
import type { PasswordService } from '../users/password.service.js';
import type { UsersService } from '../users/users.service.js';
import { AuthService } from './auth.service.js';
import type { SessionTokenService } from './session-token.service.js';

const usuario = {
  id: randomUUID(),
  email: 'ana@ejemplo.com',
  password_hash: 'hash-guardado',
  username: 'ana' as string | null,
  email_verified_at: new Date('2026-01-01T00:00:00Z') as Date | null,
  role: 'admin' as 'admin' | 'user',
  is_active: true,
  token_version: 4,
};
const publico = {
  id: usuario.id,
  email: usuario.email,
  role: usuario.role,
  username: usuario.username,
  borradoProgramadoPara: null,
};
const OCHO_HORAS = 8 * 60 * 60;
const TREINTA_DIAS = 30 * 24 * 60 * 60;
const credenciales = new UnauthorizedException(
  'Email o contraseña incorrectos',
);
const sesionInvalida = new UnauthorizedException('Sesión inválida o expirada');
const caida = () =>
  Promise.reject(
    Object.assign(new Error('postgres://u:secreto@host'), {
      code: 'ECONNREFUSED',
    }),
  );

function preparar() {
  const users = {
    findByEmailWithPassword: vi.fn().mockResolvedValue(usuario),
    findSessionState: vi.fn().mockResolvedValue(usuario),
    recordLogin: vi.fn().mockResolvedValue(undefined),
  };
  const passwords = { verify: vi.fn().mockResolvedValue(true) };
  const tokens = {
    comprobarConfiguracion: vi.fn(),
    firmar: vi.fn().mockResolvedValue('token-firmado'),
    verificar: vi.fn().mockResolvedValue({
      sub: usuario.id,
      ver: 4,
      jti: 'un-jti',
      exp: Math.floor(Date.now() / 1000) + 100,
    }),
  };
  const redis = {
    existe: vi.fn().mockResolvedValue(false),
    guardarConVencimiento: vi.fn().mockResolvedValue(undefined),
  };
  const servicio = new AuthService(
    users as unknown as UsersService,
    passwords as unknown as PasswordService,
    tokens as unknown as SessionTokenService,
    redis as unknown as RedisService,
  );
  return { servicio, users, passwords, tokens, redis };
}

let warn: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('AuthService.iniciarSesion', () => {
  const entrar = (s: AuthService) => s.iniciarSesion(usuario.email, 'clave');

  it('devuelve el token y solo id, email y rol', async () => {
    const { servicio, users, passwords, tokens } = preparar();

    await expect(entrar(servicio)).resolves.toEqual({
      token: 'token-firmado',
      usuario: publico,
      duracionSegundos: OCHO_HORAS,
    });
    expect(passwords.verify).toHaveBeenCalledWith('clave', 'hash-guardado');
    expect(users.recordLogin).toHaveBeenCalledWith(usuario.id);
    expect(tokens.firmar).toHaveBeenCalledWith(usuario.id, 4, OCHO_HORAS);
  });

  it('una cuenta sin verificar con la contraseña correcta responde 403 sin registrar el ingreso (R5)', async () => {
    const { servicio, users, tokens } = preparar();
    users.findByEmailWithPassword.mockResolvedValue({
      ...usuario,
      role: 'user',
      email_verified_at: null,
    });

    const error = await entrar(servicio).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ForbiddenException);
    expect((error as ForbiddenException).getResponse()).toEqual({
      message: 'Tenés que verificar tu email antes de ingresar.',
      codigo: 'email_no_verificado',
    });
    expect(users.recordLogin).not.toHaveBeenCalled();
    expect(tokens.firmar).not.toHaveBeenCalled();
  });

  it('una cuenta sin verificar con la contraseña incorrecta da el 401 de siempre', async () => {
    const { servicio, users, passwords } = preparar();
    users.findByEmailWithPassword.mockResolvedValue({
      ...usuario,
      email_verified_at: null,
    });
    passwords.verify.mockResolvedValue(false);

    await expect(entrar(servicio)).rejects.toThrow(credenciales);
  });

  it.each([
    ['user', true, TREINTA_DIAS],
    ['user', false, OCHO_HORAS],
    ['admin', true, OCHO_HORAS],
    ['admin', false, OCHO_HORAS],
  ] as const)(
    'un %s con recordar=%s firma una sesión de %i segundos (R20, R38)',
    async (role, recordar, segundos) => {
      const { servicio, users, tokens } = preparar();
      users.findByEmailWithPassword.mockResolvedValue({ ...usuario, role });

      const sesion = await servicio.iniciarSesion(
        usuario.email,
        'clave',
        recordar,
      );

      expect(sesion.duracionSegundos).toBe(segundos);
      expect(tokens.firmar).toHaveBeenCalledWith(usuario.id, 4, segundos);
    },
  );

  it('sin usuario compara igual contra un hash bcrypt de costo 12', async () => {
    const { servicio, users, passwords } = preparar();
    users.findByEmailWithPassword.mockResolvedValue(null);

    await expect(entrar(servicio)).rejects.toThrow(credenciales);
    expect(passwords.verify).toHaveBeenCalledWith(
      'clave',
      expect.stringMatching(/^\$2b\$12\$[./A-Za-z0-9]{53}$/),
    );
    expect(users.recordLogin).not.toHaveBeenCalled();
  });

  it('rechaza al usuario inexistente aunque la comparación dé verdadero', async () => {
    const { servicio, users, tokens } = preparar();
    users.findByEmailWithPassword.mockResolvedValue(null);

    await expect(entrar(servicio)).rejects.toThrow(credenciales);
    expect(tokens.firmar).not.toHaveBeenCalled();
  });

  it('rechaza la contraseña incorrecta', async () => {
    const { servicio, passwords, users } = preparar();
    passwords.verify.mockResolvedValue(false);

    await expect(entrar(servicio)).rejects.toThrow(credenciales);
    expect(users.recordLogin).not.toHaveBeenCalled();
  });

  it('rechaza la cuenta desactivada después de comparar', async () => {
    const { servicio, users, passwords } = preparar();
    users.findByEmailWithPassword.mockResolvedValue({
      ...usuario,
      is_active: false,
    });

    await expect(entrar(servicio)).rejects.toThrow(credenciales);
    expect(passwords.verify).toHaveBeenCalledOnce();
  });

  it('da el mismo 401 si el usuario se borra antes de registrar el ingreso', async () => {
    const { servicio, users, tokens } = preparar();
    users.recordLogin.mockRejectedValue(new NotFoundException('no está'));

    await expect(entrar(servicio)).rejects.toThrow(credenciales);
    expect(tokens.firmar).not.toHaveBeenCalled();
  });

  it('sin secreto responde 503 sin consultar la base ni gastar bcrypt', async () => {
    const { servicio, tokens, users, passwords } = preparar();
    tokens.comprobarConfiguracion.mockImplementation(() => {
      throw new ServiceUnavailableException('sin configuración');
    });

    await expect(entrar(servicio)).rejects.toThrow(ServiceUnavailableException);
    expect(users.findByEmailWithPassword).not.toHaveBeenCalled();
    expect(passwords.verify).not.toHaveBeenCalled();
  });

  it.each(['findByEmailWithPassword', 'recordLogin'] as const)(
    'responde 503 genérico si %s falla',
    async (metodo) => {
      const { servicio, users, tokens } = preparar();
      users[metodo].mockImplementation(caida);

      const fallo = await entrar(servicio).catch((e: unknown) => e);

      expect(fallo).toBeInstanceOf(ServiceUnavailableException);
      expect((fallo as Error).cause).toBeUndefined();
      expect(
        JSON.stringify((fallo as ServiceUnavailableException).getResponse()),
      ).not.toMatch(/postgres|redis|secreto|ECONN/i);
      expect(tokens.firmar).not.toHaveBeenCalled();
      expect(JSON.stringify(warn.mock.calls)).toContain('ECONNREFUSED');
      expect(JSON.stringify(warn.mock.calls)).not.toContain('secreto');
    },
  );

  it('corta una base colgada a los 5 segundos sin dejar temporizadores', async () => {
    vi.useFakeTimers();
    const { servicio, users } = preparar();
    users.findByEmailWithPassword.mockReturnValue(new Promise(() => {}));

    const resultado = entrar(servicio).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(5000);

    await expect(resultado).resolves.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(vi.getTimerCount()).toBe(0);
  });

  it('no deja temporizadores si la consulta responde', async () => {
    vi.useFakeTimers();
    const { servicio } = preparar();

    await entrar(servicio);

    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('AuthService.validarSesion', () => {
  it('devuelve el usuario fresco de la base y la sesión', async () => {
    const { servicio, redis, users } = preparar();
    users.findSessionState.mockResolvedValue({ ...usuario, role: 'user' });

    await expect(servicio.validarSesion('t')).resolves.toEqual({
      usuario: { ...publico, role: 'user', username: 'ana' },
      sesion: { jti: 'un-jti', exp: expect.any(Number) },
    });
    expect(redis.existe).toHaveBeenCalledWith('auth:deny:un-jti');
    expect(users.findSessionState).toHaveBeenCalledWith(usuario.id);
  });

  it('informa la fecha del borrado definitivo durante la gracia (R31)', async () => {
    const { servicio, users } = preparar();
    users.findSessionState.mockResolvedValue({
      ...usuario,
      deletion_scheduled_at: new Date('2027-01-10T12:00:00Z'),
    });

    const { usuario: visto } = await servicio.validarSesion('t');

    expect(visto.borradoProgramadoPara).toBe('2027-01-24T12:00:00.000Z');
  });

  it('rechaza un token anulado sin consultar la base', async () => {
    const { servicio, redis, users } = preparar();
    redis.existe.mockResolvedValue(true);

    await expect(servicio.validarSesion('t')).rejects.toThrow(sesionInvalida);
    expect(users.findSessionState).not.toHaveBeenCalled();
  });

  it.each([
    ['eliminado', null],
    ['desactivado', { ...usuario, is_active: false }],
    ['con otra versión', { ...usuario, token_version: 5 }],
  ])('rechaza un usuario %s', async (_caso, estado) => {
    const { servicio, users } = preparar();
    users.findSessionState.mockResolvedValue(estado);

    await expect(servicio.validarSesion('t')).rejects.toThrow(sesionInvalida);
  });

  it('con un token inválido no toca Redis ni la base', async () => {
    const { servicio, tokens, redis, users } = preparar();
    tokens.verificar.mockRejectedValue(sesionInvalida);

    await expect(servicio.validarSesion('t')).rejects.toThrow(sesionInvalida);
    expect(redis.existe).not.toHaveBeenCalled();
    expect(users.findSessionState).not.toHaveBeenCalled();
  });

  it('responde 503 si Redis falla, sin seguir a la base', async () => {
    const { servicio, redis, users } = preparar();
    redis.existe.mockImplementation(caida);

    await expect(servicio.validarSesion('t')).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(users.findSessionState).not.toHaveBeenCalled();
  });

  it('responde 503 si la base falla', async () => {
    const { servicio, users } = preparar();
    users.findSessionState.mockImplementation(caida);

    await expect(servicio.validarSesion('t')).rejects.toThrow(
      ServiceUnavailableException,
    );
  });
});

describe('AuthService.cerrarSesion', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(1_000_000_500);
  });

  it.each([
    [1_000_100, 100],
    [1_000_000, 1],
    [999_000, 1],
  ])('anula el token hasta que venza (exp %i)', async (exp, ttl) => {
    const { servicio, redis } = preparar();

    await servicio.cerrarSesion({ jti: 'un-jti', exp });

    expect(redis.guardarConVencimiento).toHaveBeenCalledWith(
      'auth:deny:un-jti',
      '1',
      ttl,
    );
  });

  it('responde 503 si Redis falla', async () => {
    const { servicio, redis } = preparar();
    redis.guardarConVencimiento.mockImplementation(caida);

    await expect(
      servicio.cerrarSesion({ jti: 'un-jti', exp: 1_000_100 }),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});

describe('AuthService.reemitirSesion (R28)', () => {
  it('firma con la versión vigente y el tiempo que le quedaba a la sesión', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-10T12:00:00Z'));
    try {
      const { servicio, users, tokens } = preparar();
      users.findSessionState.mockResolvedValue({
        ...usuario,
        token_version: 5,
      });
      const exp = Math.floor(Date.now() / 1000) + 3600;

      await expect(
        servicio.reemitirSesion(usuario.id, { jti: 'j', exp }),
      ).resolves.toEqual({ token: 'token-firmado', duracionSegundos: 3600 });
      expect(tokens.firmar).toHaveBeenCalledWith(usuario.id, 5, 3600);
    } finally {
      vi.useRealTimers();
    }
  });

  it('una cuenta desactivada o borrada da 401 sin firmar', async () => {
    const { servicio, users, tokens } = preparar();
    users.findSessionState.mockResolvedValue({ ...usuario, is_active: false });

    await expect(
      servicio.reemitirSesion(usuario.id, { jti: 'j', exp: 1 }),
    ).rejects.toThrow(sesionInvalida);
    users.findSessionState.mockResolvedValue(null);
    await expect(
      servicio.reemitirSesion(usuario.id, { jti: 'j', exp: 1 }),
    ).rejects.toThrow(sesionInvalida);
    expect(tokens.firmar).not.toHaveBeenCalled();
  });
});
