import {
  BadRequestException,
  ConflictException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import bcrypt from 'bcrypt';
import { onTestFinished } from 'vitest';
import type { AuthService } from '../auth/auth.service.js';
import type { EmailService } from '../email/email.service.js';
import type { RedisService } from '../redis/redis.service.js';
import { PasswordService } from '../users/password.service.js';
import type { UsersService } from '../users/users.service.js';
import { EmailCodesService } from './email-codes.service.js';
import {
  CodigosEnMemoria,
  copia,
  EmailFalso,
  RedisEnMemoria,
  type UsuarioFalso,
  UsuariosEnMemoria,
} from './en-memoria.fake-spec.js';
import { LimiteExcedidoException } from './limite-excedido.exception.js';
import { LimiteSimpleService } from './limite-simple.service.js';
import {
  CODIGO_INCORRECTO,
  DEMASIADAS_CONSULTAS,
  DEMASIADOS_INTENTOS,
  ESPERA_CODIGO,
} from './registro.constants.js';
import { RegistroService } from './registro.service.js';

const CLAVE = 'Una-clave-larga-de-prueba1';
const OTRA_CLAVE = 'Otra-clave-larga-de-prueba1';
const IP = '203.0.113.7';
const EMAIL = 'ana@ejemplo.com';
const USERNAME_EN_USO = 'Ese nombre de usuario ya está en uso';
const ASUNTO_CODIGO = 'Tu código de verificación de AstralMeta';
const ASUNTO_EXISTENTE = 'Ya tenés una cuenta en AstralMeta';

const config = {
  get: (clave: string) => (clave === 'JWT_SECRET' ? 's'.repeat(32) : undefined),
} as unknown as ConfigService;

let users: UsuariosEnMemoria;
let redis: RedisEnMemoria;
let codigos: CodigosEnMemoria;
let email: EmailFalso;
let auth: {
  comprobarConfiguracion: ReturnType<typeof vi.fn>;
  abrirSesion: ReturnType<typeof vi.fn>;
};
let emailCodes: EmailCodesService;
let servicio: RegistroService;

const hashOriginal = bcrypt.hash.bind(bcrypt);

beforeEach(() => {
  // Costo bajo para que los tests no tarden; las reglas de longitud son las reales.
  vi.spyOn(bcrypt, 'hash').mockImplementation(((clave: string) =>
    hashOriginal(clave, 4)) as never);
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-01T10:00:00Z') });
  users = new UsuariosEnMemoria();
  redis = new RedisEnMemoria();
  codigos = new CodigosEnMemoria();
  email = new EmailFalso();
  auth = {
    comprobarConfiguracion: vi.fn(),
    abrirSesion: vi.fn().mockResolvedValue({
      token: 'token',
      usuario: {},
      duracionSegundos: 28800,
    }),
  };
  emailCodes = new EmailCodesService(codigos as never, config);
  servicio = new RegistroService(
    users as unknown as UsersService,
    new PasswordService(),
    emailCodes,
    new LimiteSimpleService(redis as unknown as RedisService),
    email as unknown as EmailService,
    auth as unknown as AuthService,
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const registrar = (
  datos: Partial<{ email: string; password: string; username: string }> = {},
  ip = IP,
) =>
  servicio.registrar(
    { email: EMAIL, password: CLAVE, username: 'Ana_01', ...datos },
    ip,
  );

const verificar = (
  correo: string,
  codigo: string,
  password = CLAVE,
  ip = IP,
  username = 'Ana_01',
) => servicio.verificar(correo, codigo, password, username, ip);

/** Nombre provisorio de una cuenta pendiente: el elegido no se guarda. */
const PROVISORIO = /^usuario-[0-9a-f]{12}$/;

const restablecer = (
  correo: string,
  codigo: string,
  password: string,
  ip = IP,
) => servicio.restablecerContrasena(correo, codigo, password, ip);

/** Intentos de código rechazados contados para la IP (R3). */
const intentosIp = (purpose: 'verify_email' | 'reset_password', ip = IP) =>
  redis.contadores.get(`rl:intento:${purpose}:ip:${ip}`)?.valor ?? 0;

const avanzar = (segundos: number) =>
  vi.setSystemTime(Date.now() + segundos * 1000);

/** Deja terminar el trabajo en segundo plano (envíos fallidos y su cupo). */
const vaciar = async () => {
  for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r));
};

/** Falla si la operación espera al envío del email (R36). */
const aTiempo = <T>(promesa: Promise<T>) =>
  Promise.race([
    promesa,
    new Promise<never>((_, rechazar) =>
      setTimeout(
        () => rechazar(new Error('La respuesta esperó al envío del email')),
        1000,
      ),
    ),
  ]);

/** Rechazos de promesas sin manejar mientras corre el test. */
function vigilarRechazos(): unknown[] {
  const rechazos: unknown[] = [];
  const anotar = (motivo: unknown) => rechazos.push(motivo);
  process.on('unhandledRejection', anotar);
  onTestFinished(() => {
    process.off('unhandledRejection', anotar);
  });
  return rechazos;
}

/** Contadores del límite de envío de códigos (R4). */
const contadoresEnvio = () =>
  [...redis.contadores.keys()].filter((clave) =>
    clave.startsWith('rl:codigo:'),
  );

async function capturar(promesa: Promise<unknown>): Promise<Error> {
  try {
    await promesa;
  } catch (error) {
    return error as Error;
  }
  throw new Error('Se esperaba un error');
}

function verificada(datos: { email: string; username: string | null }) {
  users.usuarios.push({
    id: crypto.randomUUID(),
    password_hash: '$2b$04$hashguardado',
    email_verified_at: new Date('2026-01-01T00:00:00Z'),
    role: 'user',
    is_active: true,
    token_version: 1,
    ...datos,
  });
}

/** Estado completo guardado: cuentas, códigos, contadores y emails. */
const estado = () =>
  copia({
    usuarios: users.usuarios,
    codigos: codigos.filas,
    contadores: [...redis.contadores],
    enviados: email.enviados,
  });

/** Igual que `estado`, sin los contadores de intentos y de nombres por IP. */
const estadoSinIntentosIp = () => {
  const { contadores, ...resto } = estado();
  return {
    ...resto,
    contadores: contadores.filter(
      ([clave]) =>
        !clave.startsWith('rl:intento:') && !clave.startsWith('rl:username:'),
    ),
  };
};

describe('RegistroService.registrar', () => {
  it('crea la cuenta pendiente con un nombre provisorio y envía el código (R1, R2)', async () => {
    await expect(registrar()).resolves.toBeUndefined();

    expect(users.usuarios).toHaveLength(1);
    const [cuenta] = users.usuarios;
    expect(cuenta).toMatchObject({
      email: EMAIL,
      username: expect.stringMatching(PROVISORIO),
      email_verified_at: null,
      role: 'user',
    });
    expect(await bcrypt.compare(CLAVE, cuenta.password_hash!)).toBe(true);
    expect(email.enviados).toHaveLength(1);
    expect(email.enviados[0]).toMatchObject({
      to: EMAIL,
      subject: ASUNTO_CODIGO,
    });
    expect(codigos.filas).toHaveLength(1);
    expect(codigos.filas[0]).toMatchObject({
      user_id: cuenta.id,
      purpose: 'verify_email',
      attempts: 0,
    });
    expect(codigos.filas[0].code_hash).not.toContain(email.ultimoCodigo(EMAIL));
  });

  it('con una cuenta verificada envía "Ya tenés una cuenta" sin cambiar nada (R6)', async () => {
    verificada({ email: EMAIL, username: 'ana' });
    const antes = copia(users.usuarios);

    await expect(
      registrar({ username: 'otro_nombre' }),
    ).resolves.toBeUndefined();

    expect(users.usuarios).toEqual(antes);
    expect(codigos.filas).toHaveLength(0);
    expect(email.enviados).toEqual([
      expect.objectContaining({ to: EMAIL, subject: ASUNTO_EXISTENTE }),
    ]);
    expect(email.enviados[0].text).not.toMatch(/^\d{6}$/m);
  });

  it('con un email pendiente reemplaza contraseña y nombre provisorio y anula el código anterior (R7)', async () => {
    await registrar();
    const primero = email.ultimoCodigo(EMAIL);
    const { id, username: anterior } = users.usuarios[0];
    avanzar(61);

    await registrar({ password: OTRA_CLAVE, username: 'ana_nueva' });

    expect(users.usuarios).toHaveLength(1);
    expect(users.usuarios[0]).toMatchObject({
      id,
      username: expect.stringMatching(PROVISORIO),
    });
    expect(users.usuarios[0].username).not.toBe(anterior);
    expect(
      await bcrypt.compare(OTRA_CLAVE, users.usuarios[0].password_hash!),
    ).toBe(true);
    const segundo = email.ultimoCodigo(EMAIL);
    expect(email.enviados).toHaveLength(2);
    if (primero !== segundo) {
      await expect(verificar(EMAIL, primero, OTRA_CLAVE)).rejects.toThrow(
        CODIGO_INCORRECTO,
      );
    }
    await expect(verificar(EMAIL, segundo, OTRA_CLAVE)).resolves.toBeDefined();
  });

  it('un registro ajeno sobre una cuenta pendiente no deja su contraseña verificada (R7, JD-A-002)', async () => {
    // La víctima se registra; el atacante pisa el registro con su contraseña.
    await registrar();
    const id = users.usuarios[0].id;
    avanzar(61);
    await registrar({ password: OTRA_CLAVE, username: 'atacante' });
    const codigoNuevo = email.ultimoCodigo(EMAIL);

    // La víctima usa el código más nuevo con su contraseña: 400 y sigue pendiente.
    const error = await capturar(verificar(EMAIL, codigoNuevo, CLAVE));
    expect(error).toBeInstanceOf(BadRequestException);
    expect(error.message).toBe(CODIGO_INCORRECTO);
    expect(users.usuarios[0]).toMatchObject({ id, email_verified_at: null });
    expect(codigos.filas[0].attempts).toBe(1);
    expect(auth.abrirSesion).not.toHaveBeenCalled();

    // El atacante tiene su contraseña pero no el código: tampoco verifica.
    const otro = codigoNuevo === '000000' ? '111111' : '000000';
    await expect(verificar(EMAIL, otro, OTRA_CLAVE)).rejects.toThrow(
      CODIGO_INCORRECTO,
    );
    expect(users.usuarios[0].email_verified_at).toBeNull();
    expect(auth.abrirSesion).not.toHaveBeenCalled();
  });

  it('un email pendiente puede volver a registrarse con su mismo nombre', async () => {
    await registrar();
    avanzar(61);

    await expect(registrar({ password: OTRA_CLAVE })).resolves.toBeUndefined();
    expect(users.usuarios[0].username).toMatch(PROVISORIO);
  });

  it('responde 409 si el nombre es de otra cuenta, sin escribir ni enviar', async () => {
    verificada({ email: 'otra@ejemplo.com', username: 'ana_01' });
    const antes = estado();

    const error = await capturar(registrar());

    expect(error).toBeInstanceOf(ConflictException);
    expect(error.message).toBe(USERNAME_EN_USO);
    const despues = estado();
    expect(despues.usuarios).toEqual(antes.usuarios);
    expect(despues.codigos).toEqual(antes.codigos);
    expect(despues.enviados).toEqual(antes.enviados);
  });

  it('el 409 no depende de que el email ya tenga cuenta', async () => {
    verificada({ email: EMAIL, username: 'ana_01' });

    const conCuenta = await capturar(registrar());
    const sinCuenta = await capturar(registrar({ email: 'nueva@ejemplo.com' }));

    expect(conCuenta).toBeInstanceOf(ConflictException);
    expect(sinCuenta).toBeInstanceOf(ConflictException);
    expect(conCuenta.message).toBe(sinCuenta.message);
    expect(email.enviados).toHaveLength(0);
  });

  it.each([
    ['corto', 'ab', 'El nombre de usuario debe tener entre 3 y 20 caracteres'],
    [
      'con espacios',
      'ana maria',
      'El nombre de usuario solo admite letras, números, _ y -',
    ],
    ['reservado', 'Admin', 'Ese nombre de usuario está reservado'],
  ])(
    'rechaza un nombre %s con 400 sin escribir ni contar',
    async (_c, username, motivo) => {
      const error = await capturar(registrar({ username }));

      expect(error).toBeInstanceOf(BadRequestException);
      expect(error.message).toBe(motivo);
      expect(estado()).toEqual({
        usuarios: [],
        codigos: [],
        contadores: [],
        enviados: [],
      });
    },
  );

  it.each([
    ['corta', 'corta', 'La contraseña debe tener al menos 12 caracteres'],
    [
      'sin carácter especial',
      'ClaveSinSimbolo1',
      'A la contraseña le falta un carácter especial',
    ],
    [
      'de más de 72 bytes',
      'ñ'.repeat(37),
      'La contraseña no puede superar los 72 bytes (los acentos y los emojis ocupan más de uno)',
    ],
  ])(
    'rechaza una contraseña %s con 400 sin escribir ni contar',
    async (_c, password, mensaje) => {
      const error = await capturar(registrar({ password }));

      expect(error).toBeInstanceOf(BadRequestException);
      expect(error.message).toBe(mensaje);
      expect(estado()).toEqual({
        usuarios: [],
        codigos: [],
        contadores: [],
        enviados: [],
      });
    },
  );

  it('un segundo envío al mismo email antes del minuto responde 429 sin cambiar la cuenta (R4)', async () => {
    await registrar();
    const antes = estado();
    avanzar(20);

    const error = await capturar(registrar({ password: OTRA_CLAVE }));

    expect(error).toBeInstanceOf(LimiteExcedidoException);
    expect(error.message).toBe(ESPERA_CODIGO);
    expect((error as LimiteExcedidoException).getStatus()).toBe(429);
    expect((error as LimiteExcedidoException).esperaSegundos).toBe(40);
    const despues = estado();
    expect(despues.usuarios).toEqual(antes.usuarios);
    expect(despues.codigos).toEqual(antes.codigos);
    expect(despues.enviados).toEqual(antes.enviados);
  });

  it('el aviso a una cuenta verificada también respeta el límite de envíos', async () => {
    verificada({ email: EMAIL, username: 'ana' });
    await registrar({ username: 'otro_1' });

    const error = await capturar(registrar({ username: 'otro_2' }));

    expect(error).toBeInstanceOf(LimiteExcedidoException);
    expect(email.enviados).toHaveLength(1);
  });

  it('como mucho 5 envíos por hora al mismo email (R4)', async () => {
    for (let i = 0; i < 5; i++) {
      await registrar();
      avanzar(61);
    }

    const error = await capturar(registrar());

    expect(error).toBeInstanceOf(LimiteExcedidoException);
    expect((error as LimiteExcedidoException).esperaSegundos).toBe(
      3600 - 5 * 61,
    );
    expect(email.enviados).toHaveLength(5);
  });

  it('como mucho 10 registros por hora desde la misma IP', async () => {
    for (let i = 0; i < 10; i++) {
      await registrar({ email: `j${i}@ejemplo.com`, username: `jugador_${i}` });
    }

    const error = await capturar(
      registrar({ email: 'j10@ejemplo.com', username: 'jugador_10' }),
    );

    expect(error).toBeInstanceOf(LimiteExcedidoException);
    expect(error.message).toBe(ESPERA_CODIGO);
    expect(users.usuarios).toHaveLength(10);
    await expect(
      registrar(
        { email: 'j10@ejemplo.com', username: 'jugador_10' },
        '198.51.100.1',
      ),
    ).resolves.toBeUndefined();
  });

  it('si el email no sale responde igual, lo registra sin datos y no devuelve el cupo de envío (R36, B-002)', async () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const rechazos = vigilarRechazos();
    email.falla = true;

    await expect(registrar()).resolves.toBeUndefined();
    await vaciar();

    const codigo = email.ultimoCodigo(EMAIL, email.intentados);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(EMAIL);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(codigo);
    expect(rechazos).toEqual([]);
    expect(contadoresEnvio()).not.toEqual([]);
    expect(users.usuarios).toHaveLength(1);
    email.falla = false;
    await expect(registrar()).rejects.toBeInstanceOf(LimiteExcedidoException);
    expect(email.enviados).toHaveLength(0);
  });

  it('si el aviso a una cuenta verificada no sale, responde igual y no devuelve el cupo (R6, R36)', async () => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    const rechazos = vigilarRechazos();
    verificada({ email: EMAIL, username: 'ana' });
    email.falla = true;

    await expect(registrar({ username: 'otro_1' })).resolves.toBeUndefined();
    await vaciar();

    expect(rechazos).toEqual([]);
    expect(contadoresEnvio()).not.toEqual([]);
  });

  it('responde sin esperar a que el email termine de enviarse (R36, W1)', async () => {
    email.cuelga = true;

    await expect(aTiempo(registrar())).resolves.toBeUndefined();

    expect(email.intentados).toEqual([
      expect.objectContaining({ to: EMAIL, subject: ASUNTO_CODIGO }),
    ]);
    expect(users.usuarios).toHaveLength(1);
  });

  it('registros en paralelo desde una IP dejan pasar exactamente 10 (W2)', async () => {
    const resultados = await Promise.allSettled(
      Array.from({ length: 15 }, (_, i) =>
        registrar({ email: `p${i}@ejemplo.com`, username: `paralelo_${i}` }),
      ),
    );

    const rechazados = resultados.filter((r) => r.status === 'rejected');
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(10);
    expect(rechazados).toHaveLength(5);
    for (const r of rechazados) {
      expect((r as PromiseRejectedResult).reason).toBeInstanceOf(
        LimiteExcedidoException,
      );
    }
    expect(users.usuarios).toHaveLength(10);
    expect(redis.contadores.get(`rl:registro:ip:${IP}`)?.valor).toBe(10);
  });

  it('sin Redis responde 503 sin escribir ni enviar', async () => {
    redis.caido = true;

    const error = await capturar(registrar());

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(users.usuarios).toHaveLength(0);
    expect(email.enviados).toHaveLength(0);
  });

  it('sin base responde 503 sin enviar', async () => {
    users.caido = true;

    const error = await capturar(registrar());

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    expect(email.enviados).toHaveLength(0);
  });
});

describe('RegistroService.verificar', () => {
  it('con el código correcto marca la cuenta verificada y abre la sesión normal', async () => {
    await registrar();
    const codigo = email.ultimoCodigo(EMAIL);

    await expect(verificar(EMAIL, codigo)).resolves.toEqual({
      token: 'token',
      usuario: {},
      duracionSegundos: 28800,
    });

    expect(users.usuarios[0].email_verified_at).toEqual(new Date());
    expect(codigos.filas).toHaveLength(0);
    expect(auth.abrirSesion).toHaveBeenCalledWith(
      expect.objectContaining({ id: users.usuarios[0].id, username: 'ana_01' }),
    );
    expect(auth.abrirSesion.mock.calls[0]).toHaveLength(1);
  });

  it('acepta el código con espacios alrededor', async () => {
    await registrar();

    await expect(
      verificar(EMAIL, ` ${email.ultimoCodigo(EMAIL)} `),
    ).resolves.toBeDefined();
  });

  it('con un código incorrecto responde 400 y la cuenta sigue pendiente', async () => {
    await registrar();
    const codigo = email.ultimoCodigo(EMAIL);
    const otro = codigo === '000000' ? '111111' : '000000';

    const error = await capturar(verificar(EMAIL, otro));

    expect(error).toBeInstanceOf(BadRequestException);
    expect(error.message).toBe(CODIGO_INCORRECTO);
    expect(users.usuarios[0].email_verified_at).toBeNull();
    expect(codigos.filas[0].attempts).toBe(1);
    expect(intentosIp('verify_email')).toBe(1);
    expect(auth.abrirSesion).not.toHaveBeenCalled();
  });

  it('con el código correcto y otra contraseña responde el mismo 400 y gasta el intento (R7)', async () => {
    await registrar();
    const codigo = email.ultimoCodigo(EMAIL);
    const antes = estadoSinIntentosIp();

    const error = await capturar(verificar(EMAIL, codigo, OTRA_CLAVE));

    expect(error).toBeInstanceOf(BadRequestException);
    expect(error.message).toBe(CODIGO_INCORRECTO);
    const despues = estadoSinIntentosIp();
    expect(despues.usuarios).toEqual(antes.usuarios);
    expect(despues.contadores).toEqual(antes.contadores);
    expect(despues.codigos).toEqual([{ ...antes.codigos[0], attempts: 1 }]);
    expect(intentosIp('verify_email')).toBe(1);
    expect(auth.abrirSesion).not.toHaveBeenCalled();
    await expect(verificar(EMAIL, codigo)).resolves.toBeDefined();
  });

  it('10 códigos incorrectos en paralelo cuentan todos y anulan el código (R3, JD-A-001)', async () => {
    await registrar();
    const codigo = email.ultimoCodigo(EMAIL);
    const otro = codigo === '000000' ? '111111' : '000000';

    const resultados = await Promise.allSettled(
      Array.from({ length: 10 }, () => verificar(EMAIL, otro)),
    );

    expect(resultados.every((r) => r.status === 'rejected')).toBe(true);
    expect(codigos.filas).toHaveLength(0);
    await expect(verificar(EMAIL, codigo)).rejects.toThrow(CODIGO_INCORRECTO);
    expect(users.usuarios[0].email_verified_at).toBeNull();
  });

  it('como mucho 20 intentos rechazados cada 10 minutos por IP (R3)', async () => {
    await registrar();
    const codigo = email.ultimoCodigo(EMAIL);
    for (let i = 0; i < 20; i++) {
      await expect(
        // Una sin cuenta también cuenta (el hash ficticio es lento: solo una).
        verificar(i === 0 ? 'nadie@ejemplo.com' : EMAIL, '000000', OTRA_CLAVE),
      ).rejects.toThrow(CODIGO_INCORRECTO);
    }
    const antes = estado();

    const error = await capturar(verificar(EMAIL, codigo));

    expect(error).toBeInstanceOf(LimiteExcedidoException);
    expect(error.message).toBe(DEMASIADOS_INTENTOS);
    expect((error as LimiteExcedidoException).esperaSegundos).toBe(600);
    expect(estado()).toEqual(antes);
    // Otra IP no queda bloqueada.
    await expect(
      verificar(EMAIL, codigo, CLAVE, '198.51.100.9'),
    ).rejects.toThrow(CODIGO_INCORRECTO);
    avanzar(600);
    await expect(verificar(EMAIL, codigo)).rejects.toThrow(CODIGO_INCORRECTO);
  });

  it('a los 15 minutos el código venció (R2)', async () => {
    await registrar();
    const codigo = email.ultimoCodigo(EMAIL);
    avanzar(15 * 60);

    await expect(verificar(EMAIL, codigo)).rejects.toThrow(CODIGO_INCORRECTO);
    expect(users.usuarios[0].email_verified_at).toBeNull();
  });

  it('el mismo 400 si el email no existe o ya está verificado', async () => {
    verificada({ email: 'vieja@ejemplo.com', username: 'vieja' });
    const antes = copia(users.usuarios);

    for (const correo of ['nadie@ejemplo.com', 'vieja@ejemplo.com']) {
      const error = await capturar(verificar(correo, '123456'));
      expect(error).toBeInstanceOf(BadRequestException);
      expect(error.message).toBe(CODIGO_INCORRECTO);
    }
    expect(users.usuarios).toEqual(antes);
    expect(auth.abrirSesion).not.toHaveBeenCalled();
  });

  it('sin configuración de sesión responde 503 sin gastar el código', async () => {
    await registrar();
    const codigo = email.ultimoCodigo(EMAIL);
    auth.comprobarConfiguracion.mockImplementation(() => {
      throw new ServiceUnavailableException('sin configuración');
    });

    await expect(verificar(EMAIL, codigo)).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(codigos.filas).toHaveLength(1);
    expect(users.usuarios[0].email_verified_at).toBeNull();
  });
});

describe('RegistroService.verificar: el nombre se reserva al verificar (R6)', () => {
  const conNombre = (codigo: string, username: string, correo = EMAIL) =>
    verificar(correo, codigo, CLAVE, IP, username);

  it('guarda el nombre normalizado y lo usa en la sesión', async () => {
    await registrar();

    await conNombre(email.ultimoCodigo(EMAIL), '  Ana_Final ');

    expect(users.usuarios[0].username).toBe('ana_final');
    expect(auth.abrirSesion).toHaveBeenCalledWith(
      expect.objectContaining({ username: 'ana_final' }),
    );
  });

  it('un nombre tomado responde 409 sin gastar el código, exista o no la cuenta', async () => {
    verificada({ email: 'otra@ejemplo.com', username: 'tomado' });
    await registrar();
    const codigo = email.ultimoCodigo(EMAIL);
    const antes = copia(codigos.filas);

    for (const correo of [EMAIL, 'nadie@ejemplo.com', 'otra@ejemplo.com']) {
      const error = await capturar(conNombre(codigo, 'Tomado', correo));
      expect(error).toBeInstanceOf(ConflictException);
      expect(error.message).toBe(USERNAME_EN_USO);
    }
    expect(codigos.filas).toEqual(antes);
    expect(intentosIp('verify_email')).toBe(0);
    await expect(conNombre(codigo, 'libre_1')).resolves.toBeDefined();
  });

  it('un nombre inválido responde 400 sin contar ni gastar nada', async () => {
    await registrar();
    const antes = estado();

    const error = await capturar(conNombre(email.ultimoCodigo(EMAIL), 'admin'));

    expect(error).toBeInstanceOf(BadRequestException);
    expect(error.message).toBe('Ese nombre de usuario está reservado');
    expect(estado()).toEqual(antes);
  });

  it('comparte el límite de consulta de nombres por IP', async () => {
    await registrar();
    for (let i = 0; i < 30; i++) {
      await servicio.usernameDisponible(`nombre_${i}`, IP);
    }
    const antes = estado();

    const error = await capturar(
      conNombre(email.ultimoCodigo(EMAIL), 'ana_01'),
    );

    expect(error).toBeInstanceOf(LimiteExcedidoException);
    expect(error.message).toBe(DEMASIADAS_CONSULTAS);
    expect(estado()).toEqual(antes);
  });

  it('si otro toma el nombre justo antes, responde 409 y la cuenta sigue pendiente', async () => {
    await registrar();
    verificada({ email: 'otra@ejemplo.com', username: 'ana_01' });
    vi.spyOn(users, 'findIdByUsername').mockResolvedValueOnce(null);

    const error = await capturar(
      conNombre(email.ultimoCodigo(EMAIL), 'ana_01'),
    );

    expect(error).toBeInstanceOf(ConflictException);
    expect(error.message).toBe(USERNAME_EN_USO);
    expect(users.usuarios[0].email_verified_at).toBeNull();
    expect(auth.abrirSesion).not.toHaveBeenCalled();
  });
});

describe('RegistroService.reenviar', () => {
  it('a una cuenta pendiente le envía un código nuevo que anula el anterior (R4)', async () => {
    await registrar();
    const primero = email.ultimoCodigo(EMAIL);
    avanzar(61);

    await expect(servicio.reenviar(EMAIL)).resolves.toBeUndefined();

    const segundo = email.ultimoCodigo(EMAIL);
    expect(email.enviados).toHaveLength(2);
    expect(email.enviados[1].subject).toBe(ASUNTO_CODIGO);
    expect(codigos.filas).toHaveLength(1);
    if (primero !== segundo) {
      await expect(verificar(EMAIL, primero)).rejects.toThrow(
        CODIGO_INCORRECTO,
      );
    }
    await expect(verificar(EMAIL, segundo)).resolves.toBeDefined();
  });

  it('a un email sin cuenta o ya verificado no le envía nada y responde igual', async () => {
    verificada({ email: 'vieja@ejemplo.com', username: 'vieja' });

    await expect(
      servicio.reenviar('nadie@ejemplo.com'),
    ).resolves.toBeUndefined();
    await expect(
      servicio.reenviar('vieja@ejemplo.com'),
    ).resolves.toBeUndefined();

    expect(email.enviados).toHaveLength(0);
    expect(codigos.filas).toHaveLength(0);
  });

  it('el límite de 1 por minuto vale igual exista o no la cuenta (R4)', async () => {
    await registrar();

    const pendiente = await capturar(servicio.reenviar(EMAIL));
    await servicio.reenviar('nadie@ejemplo.com');
    const inexistente = await capturar(servicio.reenviar('nadie@ejemplo.com'));

    for (const error of [pendiente, inexistente]) {
      expect(error).toBeInstanceOf(LimiteExcedidoException);
      expect(error.message).toBe(ESPERA_CODIGO);
      expect((error as LimiteExcedidoException).esperaSegundos).toBe(60);
    }
    expect(email.enviados).toHaveLength(1);
  });

  it('si el email no sale responde igual, lo registra sin datos y no devuelve el cupo (R36, B-002)', async () => {
    await registrar();
    avanzar(61);
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const rechazos = vigilarRechazos();
    email.falla = true;

    await expect(servicio.reenviar(EMAIL)).resolves.toBeUndefined();
    await vaciar();

    const codigo = email.ultimoCodigo(EMAIL, email.intentados);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(EMAIL);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(codigo);
    expect(rechazos).toEqual([]);
    email.falla = false;
    await expect(servicio.reenviar(EMAIL)).rejects.toBeInstanceOf(
      LimiteExcedidoException,
    );
    expect(email.enviados).toHaveLength(1);
  });

  it('responde sin esperar a que el email termine de enviarse (R36, W1)', async () => {
    await registrar();
    avanzar(61);
    email.cuelga = true;

    await expect(aTiempo(servicio.reenviar(EMAIL))).resolves.toBeUndefined();
    expect(email.intentados).toHaveLength(2);
  });

  it('10 reenvíos en paralelo envían un solo código (R4, W2)', async () => {
    await registrar();
    avanzar(61);

    const resultados = await Promise.allSettled(
      Array.from({ length: 10 }, () => servicio.reenviar(EMAIL)),
    );

    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    for (const r of resultados.filter((r) => r.status === 'rejected')) {
      expect((r as PromiseRejectedResult).reason).toBeInstanceOf(
        LimiteExcedidoException,
      );
    }
    expect(email.enviados).toHaveLength(2);
  });
});

describe('RegistroService.usernameDisponible (R11)', () => {
  it('un nombre libre está disponible', async () => {
    await expect(servicio.usernameDisponible('Libre_1', IP)).resolves.toEqual({
      disponible: true,
    });
  });

  it('un nombre tomado no está disponible, sin importar mayúsculas', async () => {
    verificada({ email: 'otra@ejemplo.com', username: 'tomado' });

    await expect(servicio.usernameDisponible(' TOMADO ', IP)).resolves.toEqual({
      disponible: false,
      motivo: USERNAME_EN_USO,
    });
  });

  it('un nombre inválido devuelve el motivo sin contar la consulta', async () => {
    await expect(servicio.usernameDisponible('api', IP)).resolves.toEqual({
      disponible: false,
      motivo: 'Ese nombre de usuario está reservado',
    });
    expect(redis.contadores.size).toBe(0);
  });

  it('como mucho 30 consultas por minuto por IP', async () => {
    for (let i = 0; i < 30; i++) {
      await servicio.usernameDisponible(`nombre_${i}`, IP);
    }

    const error = await capturar(servicio.usernameDisponible('nombre_30', IP));

    expect(error).toBeInstanceOf(LimiteExcedidoException);
    expect(error.message).toBe(DEMASIADAS_CONSULTAS);
    expect((error as LimiteExcedidoException).esperaSegundos).toBe(60);
    await expect(
      servicio.usernameDisponible('nombre_30', '198.51.100.1'),
    ).resolves.toEqual({ disponible: true });
  });
});

const ASUNTO_CODIGO_CONTRASENA =
  'Tu código para cambiar la contraseña de AstralMeta';
const ASUNTO_CONTRASENA_CAMBIADA = 'Tu contraseña de AstralMeta cambió';
const CLAVE_NUEVA = 'Una-clave-nueva-de-prueba1';

/** Agrega una cuenta verificada de rol `user` con los cambios dados. */
function cuenta(datos: Partial<UsuarioFalso> = {}): UsuarioFalso {
  const usuario: UsuarioFalso = {
    id: crypto.randomUUID(),
    email: EMAIL,
    username: 'ana',
    password_hash: '$2b$04$hashguardado',
    email_verified_at: new Date('2026-01-01T00:00:00Z'),
    role: 'user',
    is_active: true,
    token_version: 1,
    ...datos,
  };
  users.usuarios.push(usuario);
  return usuario;
}

const sinCodigos = () => ({ codigos: [], enviados: [] });

describe('RegistroService.pedirCodigoContrasena (R22)', () => {
  it('a una cuenta verificada le envía un código de un solo uso', async () => {
    const ana = cuenta();
    const antes = copia(users.usuarios);

    await expect(
      servicio.pedirCodigoContrasena(EMAIL),
    ).resolves.toBeUndefined();

    expect(email.enviados).toEqual([
      expect.objectContaining({ to: EMAIL, subject: ASUNTO_CODIGO_CONTRASENA }),
    ]);
    const codigo = email.ultimoCodigo(EMAIL);
    expect(codigos.filas).toEqual([
      expect.objectContaining({
        user_id: ana.id,
        purpose: 'reset_password',
        attempts: 0,
      }),
    ]);
    expect(codigos.filas[0].code_hash).not.toContain(codigo);
    expect(users.usuarios).toEqual(antes);
    expect(redis.contadores.size).toBe(2);
  });

  it.each([
    ['un email sin cuenta', () => undefined],
    ['una cuenta admin', () => cuenta({ role: 'admin', username: null })],
    ['una cuenta sin verificar', () => cuenta({ email_verified_at: null })],
    ['una cuenta desactivada', () => cuenta({ is_active: false })],
  ])(
    'con %s responde igual sin enviar nada, pero cuenta el envío',
    async (_caso, preparar) => {
      preparar();
      const antes = copia(users.usuarios);

      await expect(
        servicio.pedirCodigoContrasena(EMAIL),
      ).resolves.toBeUndefined();

      expect({ codigos: codigos.filas, enviados: email.enviados }).toEqual(
        sinCodigos(),
      );
      expect(users.usuarios).toEqual(antes);
      expect(redis.contadores.size).toBe(2);
      const error = await capturar(servicio.pedirCodigoContrasena(EMAIL));
      expect(error).toBeInstanceOf(LimiteExcedidoException);
    },
  );

  it('un segundo pedido antes del minuto responde 429 sin cambiar nada, exista o no la cuenta (R4)', async () => {
    cuenta();
    await servicio.pedirCodigoContrasena(EMAIL);
    await servicio.pedirCodigoContrasena('nadie@ejemplo.com');
    const antes = estado();
    avanzar(20);

    for (const correo of [EMAIL, 'nadie@ejemplo.com']) {
      const error = await capturar(servicio.pedirCodigoContrasena(correo));
      expect(error).toBeInstanceOf(LimiteExcedidoException);
      expect(error.message).toBe(ESPERA_CODIGO);
      expect((error as LimiteExcedidoException).getStatus()).toBe(429);
      expect((error as LimiteExcedidoException).esperaSegundos).toBe(40);
    }
    expect(estado()).toEqual(antes);
  });

  it('como mucho 5 códigos por hora al mismo email (R4)', async () => {
    cuenta();
    for (let i = 0; i < 5; i++) {
      await servicio.pedirCodigoContrasena(EMAIL);
      avanzar(61);
    }

    const error = await capturar(servicio.pedirCodigoContrasena(EMAIL));

    expect(error).toBeInstanceOf(LimiteExcedidoException);
    expect((error as LimiteExcedidoException).esperaSegundos).toBe(
      3600 - 5 * 61,
    );
    expect(email.enviados).toHaveLength(5);
  });

  it('un código nuevo anula el anterior (R4)', async () => {
    cuenta();
    await servicio.pedirCodigoContrasena(EMAIL);
    const primero = email.ultimoCodigo(EMAIL);
    avanzar(61);
    await servicio.pedirCodigoContrasena(EMAIL);
    const segundo = email.ultimoCodigo(EMAIL);

    expect(codigos.filas).toHaveLength(1);
    if (primero !== segundo) {
      await expect(restablecer(EMAIL, primero, CLAVE_NUEVA)).rejects.toThrow(
        CODIGO_INCORRECTO,
      );
    }
    await expect(
      restablecer(EMAIL, segundo, CLAVE_NUEVA),
    ).resolves.toBeUndefined();
  });

  it('el límite es distinto del de verificación de email', async () => {
    await registrar();
    cuenta({ email: 'otra@ejemplo.com', username: 'otra' });

    await expect(
      servicio.pedirCodigoContrasena('otra@ejemplo.com'),
    ).resolves.toBeUndefined();
    await expect(
      servicio.pedirCodigoContrasena(EMAIL),
    ).resolves.toBeUndefined();
  });

  it('si el email no sale responde igual, lo registra sin datos y no devuelve el cupo (R36, B-002)', async () => {
    cuenta();
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const rechazos = vigilarRechazos();
    email.falla = true;

    await expect(
      servicio.pedirCodigoContrasena(EMAIL),
    ).resolves.toBeUndefined();
    await vaciar();

    const codigo = email.ultimoCodigo(EMAIL, email.intentados);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(EMAIL);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(codigo);
    expect(rechazos).toEqual([]);
    expect(redis.contadores.size).toBeGreaterThan(0);
    email.falla = false;
    await expect(servicio.pedirCodigoContrasena(EMAIL)).rejects.toBeInstanceOf(
      LimiteExcedidoException,
    );
    expect(email.enviados).toHaveLength(0);
  });

  it('responde sin esperar a que el email termine de enviarse (R36, W1)', async () => {
    cuenta();
    email.cuelga = true;

    await expect(
      aTiempo(servicio.pedirCodigoContrasena(EMAIL)),
    ).resolves.toBeUndefined();
    expect(email.intentados).toHaveLength(1);
  });

  it('10 pedidos en paralelo envían un solo código (R4, R22, W2)', async () => {
    cuenta();

    const resultados = await Promise.allSettled(
      Array.from({ length: 10 }, () => servicio.pedirCodigoContrasena(EMAIL)),
    );

    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(email.enviados).toHaveLength(1);
    expect(codigos.filas).toHaveLength(1);
  });

  it('sin Redis responde 503 sin enviar', async () => {
    cuenta();
    redis.caido = true;

    await expect(servicio.pedirCodigoContrasena(EMAIL)).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(email.enviados).toHaveLength(0);
    expect(codigos.filas).toHaveLength(0);
  });
});

describe('RegistroService.restablecerContrasena (R23, R24)', () => {
  async function pedir(datos: Partial<UsuarioFalso> = {}) {
    const usuario = cuenta(datos);
    await servicio.pedirCodigoContrasena(EMAIL);
    return { usuario, codigo: email.ultimoCodigo(EMAIL) };
  }

  const otroCodigo = (codigo: string) =>
    codigo === '000000' ? '111111' : '000000';

  it('cambia la contraseña, cierra las sesiones, gasta el código y avisa por email (R23)', async () => {
    const { usuario, codigo } = await pedir();
    const contadores = copia([...redis.contadores]);

    await expect(
      restablecer(EMAIL, ` ${codigo} `, CLAVE_NUEVA),
    ).resolves.toBeUndefined();

    expect(await bcrypt.compare(CLAVE_NUEVA, usuario.password_hash!)).toBe(
      true,
    );
    expect(usuario.token_version).toBe(2);
    expect(usuario.password_changed_at).toEqual(new Date());
    expect(codigos.filas).toHaveLength(0);
    expect(email.enviados).toHaveLength(2);
    expect(email.enviados[1]).toMatchObject({
      to: EMAIL,
      subject: ASUNTO_CONTRASENA_CAMBIADA,
    });
    expect(email.enviados[1].text).not.toMatch(/^\d{6}$/m);
    expect([...redis.contadores]).toEqual(contadores);
  });

  it('el código sirve una sola vez', async () => {
    const { usuario, codigo } = await pedir();
    await restablecer(EMAIL, codigo, CLAVE_NUEVA);
    const antes = copia(users.usuarios);

    const error = await capturar(
      restablecer(EMAIL, codigo, `${CLAVE_NUEVA}-2`),
    );

    expect(error).toBeInstanceOf(BadRequestException);
    expect(error.message).toBe(CODIGO_INCORRECTO);
    expect(users.usuarios).toEqual(antes);
    expect(usuario.token_version).toBe(2);
  });

  it('a una cuenta sin contraseña (solo Google o Discord) le crea una (R24)', async () => {
    const { usuario, codigo } = await pedir({ password_hash: null });

    await restablecer(EMAIL, codigo, CLAVE_NUEVA);

    expect(usuario.password_hash).not.toBeNull();
    expect(await bcrypt.compare(CLAVE_NUEVA, usuario.password_hash!)).toBe(
      true,
    );
    expect(usuario.token_version).toBe(2);
  });

  it('si el aviso no sale, el cambio queda hecho y se registra sin el email', async () => {
    const warn = vi
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => {});
    const { usuario, codigo } = await pedir();
    const rechazos = vigilarRechazos();
    email.falla = true;

    await expect(
      restablecer(EMAIL, codigo, CLAVE_NUEVA),
    ).resolves.toBeUndefined();
    await vaciar();

    expect(await bcrypt.compare(CLAVE_NUEVA, usuario.password_hash!)).toBe(
      true,
    );
    expect(usuario.token_version).toBe(2);
    expect(codigos.filas).toHaveLength(0);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(EMAIL);
    expect(rechazos).toEqual([]);
  });

  it('el aviso de contraseña cambiada no demora la respuesta (R36, W1)', async () => {
    const { usuario, codigo } = await pedir();
    email.cuelga = true;

    await expect(
      aTiempo(restablecer(EMAIL, codigo, CLAVE_NUEVA)),
    ).resolves.toBeUndefined();
    expect(usuario.token_version).toBe(2);
    expect(email.intentados.at(-1)?.subject).toBe(ASUNTO_CONTRASENA_CAMBIADA);
  });

  it.each([
    ['corta', 'corta', 'La contraseña debe tener al menos 12 caracteres'],
    [
      'sin carácter especial',
      'ClaveSinSimbolo1',
      'A la contraseña le falta un carácter especial',
    ],
    [
      'de más de 72 bytes',
      'ñ'.repeat(37),
      'La contraseña no puede superar los 72 bytes (los acentos y los emojis ocupan más de uno)',
    ],
  ])(
    'con una contraseña %s responde 400 sin gastar el intento ni cambiar nada',
    async (_caso, password, mensaje) => {
      const { codigo } = await pedir();
      const antes = estado();

      const error = await capturar(restablecer(EMAIL, codigo, password));

      expect(error).toBeInstanceOf(BadRequestException);
      expect(error.message).toBe(mensaje);
      expect(estado()).toEqual(antes);
      await expect(
        restablecer(EMAIL, codigo, CLAVE_NUEVA),
      ).resolves.toBeUndefined();
    },
  );

  it('con un código incorrecto responde 400, suma un intento y no cambia la cuenta (R3)', async () => {
    const { codigo } = await pedir();
    const antes = estado();

    const error = await capturar(
      restablecer(EMAIL, otroCodigo(codigo), CLAVE_NUEVA),
    );

    expect(error).toBeInstanceOf(BadRequestException);
    expect(error.message).toBe(CODIGO_INCORRECTO);
    const despues = estadoSinIntentosIp();
    expect(despues.usuarios).toEqual(antes.usuarios);
    expect(despues.contadores).toEqual(antes.contadores);
    expect(despues.enviados).toEqual(antes.enviados);
    expect(despues.codigos).toEqual([{ ...antes.codigos[0], attempts: 1 }]);
    expect(intentosIp('reset_password')).toBe(1);
  });

  it('10 códigos incorrectos en paralelo cuentan todos y anulan el código (R3, JD-A-001)', async () => {
    const { usuario, codigo } = await pedir();

    const resultados = await Promise.allSettled(
      Array.from({ length: 10 }, () =>
        restablecer(EMAIL, otroCodigo(codigo), CLAVE_NUEVA),
      ),
    );

    expect(resultados.every((r) => r.status === 'rejected')).toBe(true);
    expect(codigos.filas).toHaveLength(0);
    await expect(restablecer(EMAIL, codigo, CLAVE_NUEVA)).rejects.toThrow(
      CODIGO_INCORRECTO,
    );
    expect(usuario.token_version).toBe(1);
  });

  it('como mucho 20 intentos rechazados cada 10 minutos por IP (R3)', async () => {
    const { usuario, codigo } = await pedir();
    for (let i = 0; i < 20; i++) {
      await expect(
        restablecer('nadie@ejemplo.com', codigo, CLAVE_NUEVA),
      ).rejects.toThrow(CODIGO_INCORRECTO);
    }
    const antes = estado();

    const error = await capturar(restablecer(EMAIL, codigo, CLAVE_NUEVA));

    expect(error).toBeInstanceOf(LimiteExcedidoException);
    expect(error.message).toBe(DEMASIADOS_INTENTOS);
    expect(estado()).toEqual(antes);
    expect(usuario.token_version).toBe(1);
    await expect(
      restablecer(EMAIL, codigo, CLAVE_NUEVA, '198.51.100.9'),
    ).resolves.toBeUndefined();
  });

  it('al quinto intento fallido el código queda anulado (R3)', async () => {
    const { usuario, codigo } = await pedir();
    for (let i = 0; i < 5; i++) {
      await expect(
        restablecer(EMAIL, otroCodigo(codigo), CLAVE_NUEVA),
      ).rejects.toThrow(CODIGO_INCORRECTO);
    }

    await expect(restablecer(EMAIL, codigo, CLAVE_NUEVA)).rejects.toThrow(
      CODIGO_INCORRECTO,
    );
    expect(usuario.token_version).toBe(1);
  });

  it('a los 15 minutos el código venció (R2)', async () => {
    const { codigo } = await pedir();
    const usuarios = copia(users.usuarios);
    avanzar(15 * 60);

    await expect(restablecer(EMAIL, codigo, CLAVE_NUEVA)).rejects.toThrow(
      CODIGO_INCORRECTO,
    );
    expect(users.usuarios).toEqual(usuarios);
    expect(email.enviados).toHaveLength(1);
  });

  it('un código de verificación de email no sirve para cambiar la contraseña', async () => {
    await registrar();
    const codigo = email.ultimoCodigo(EMAIL);
    const antes = estado();

    await expect(restablecer(EMAIL, codigo, CLAVE_NUEVA)).rejects.toThrow(
      CODIGO_INCORRECTO,
    );
    expect(estadoSinIntentosIp()).toEqual(antes);
    expect(intentosIp('reset_password')).toBe(1);
  });

  it.each([
    ['un email sin cuenta', null],
    ['una cuenta admin', { role: 'admin', username: null }],
    ['una cuenta sin verificar', { email_verified_at: null }],
    ['una cuenta desactivada', { is_active: false }],
  ] as const)(
    'con %s responde el mismo 400 sin gastar el código ni cambiar nada',
    async (_caso, datos) => {
      // Un código válido emitido igual, para probar que no se acepta.
      const usuario = cuenta(datos ?? { email: 'otra@ejemplo.com' });
      const codigo = await emailCodes.emitir(usuario.id, 'reset_password');
      const antes = estado();

      const error = await capturar(restablecer(EMAIL, codigo, CLAVE_NUEVA));

      expect(error).toBeInstanceOf(BadRequestException);
      expect(error.message).toBe(CODIGO_INCORRECTO);
      // Solo suma el intento de la IP, igual con o sin cuenta.
      expect(estadoSinIntentosIp()).toEqual(antes);
      expect(intentosIp('reset_password')).toBe(1);
    },
  );

  it('sin base responde 503 sin gastar el código', async () => {
    const { codigo } = await pedir();
    const antes = estado();
    users.caido = true;

    await expect(restablecer(EMAIL, codigo, CLAVE_NUEVA)).rejects.toThrow(
      ServiceUnavailableException,
    );
    expect(estado()).toEqual(antes);
  });
});
