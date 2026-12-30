import { createHash } from 'node:crypto';
import { Logger, ServiceUnavailableException } from '@nestjs/common';
import type { RedisService } from '../redis/redis.service.js';
import { RedisEnMemoria } from './en-memoria.fake-spec.js';
import {
  LimiteSimpleService,
  SCRIPT_CONSULTAR_LIMITE,
  SCRIPT_LIBERAR_LIMITE,
  SCRIPT_RESERVAR_LIMITE,
  SCRIPT_SUMAR_LIMITE,
} from './limite-simple.service.js';
import {
  reglaDisponibilidad,
  reglaRegistro,
  reglasEnvioCodigo,
} from './limites.js';

const crear = (respuesta: unknown) => {
  const evaluar = vi.fn().mockResolvedValue(respuesta);
  const servicio = new LimiteSimpleService({
    evaluar,
  } as unknown as RedisService);
  return { servicio, evaluar };
};

const reglas = [
  { clave: 'rl:a', limite: 1, ventanaSegundos: 60 },
  { clave: 'rl:b', limite: 5, ventanaSegundos: 3600 },
];

beforeEach(() => {
  vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
});

afterEach(() => vi.restoreAllMocks());

describe('LimiteSimpleService', () => {
  it('consultar pasa límite y ventana de cada clave y devuelve la espera', async () => {
    const { servicio, evaluar } = crear(17);

    await expect(servicio.consultar(reglas)).resolves.toBe(17);
    expect(evaluar).toHaveBeenCalledWith(
      SCRIPT_CONSULTAR_LIMITE,
      ['rl:a', 'rl:b'],
      ['1', '60', '5', '3600'],
    );
  });

  it('sumar pasa la ventana de cada clave', async () => {
    const { servicio, evaluar } = crear(1);

    await servicio.sumar(reglas);

    expect(evaluar).toHaveBeenCalledWith(
      SCRIPT_SUMAR_LIMITE,
      ['rl:a', 'rl:b'],
      ['60', '3600'],
    );
  });

  it('reservar pasa límite y ventana de cada clave en una sola llamada y devuelve la espera (W2)', async () => {
    const { servicio, evaluar } = crear(0);

    await expect(servicio.reservar(reglas)).resolves.toBe(0);
    expect(evaluar).toHaveBeenCalledTimes(1);
    expect(evaluar).toHaveBeenCalledWith(
      SCRIPT_RESERVAR_LIMITE,
      ['rl:a', 'rl:b'],
      ['1', '60', '5', '3600'],
    );
  });

  it('liberar pasa las claves (W2)', async () => {
    const { servicio, evaluar } = crear(1);

    await servicio.liberar(reglas);

    expect(evaluar).toHaveBeenCalledWith(
      SCRIPT_LIBERAR_LIMITE,
      ['rl:a', 'rl:b'],
      [],
    );
  });

  it.each([['texto'], [-1], [1.5], [null]])(
    'una respuesta inesperada (%j) es un 503',
    async (respuesta) => {
      const { servicio } = crear(respuesta);

      await expect(servicio.consultar(reglas)).rejects.toThrow(
        ServiceUnavailableException,
      );
      await expect(servicio.reservar(reglas)).rejects.toThrow(
        ServiceUnavailableException,
      );
    },
  );

  it('sin Redis responde 503', async () => {
    const servicio = new LimiteSimpleService({
      evaluar: vi.fn().mockRejectedValue(new Error('caído')),
    } as unknown as RedisService);

    for (const operacion of [
      () => servicio.consultar(reglas),
      () => servicio.sumar(reglas),
      () => servicio.reservar(reglas),
      () => servicio.liberar(reglas),
    ]) {
      await expect(operacion()).rejects.toThrow(ServiceUnavailableException);
    }
  });
});

describe('LimiteSimpleService.reservar contra el script emulado (W2)', () => {
  let redis: RedisEnMemoria;
  let servicio: LimiteSimpleService;

  beforeEach(() => {
    redis = new RedisEnMemoria();
    servicio = new LimiteSimpleService(redis as unknown as RedisService);
  });

  const valores = () =>
    Object.fromEntries(
      [...redis.contadores].map(([clave, { valor }]) => [clave, valor]),
    );

  it('N reservas en paralelo dejan pasar exactamente el límite', async () => {
    const regla = [{ clave: 'rl:x', limite: 5, ventanaSegundos: 3600 }];

    const esperas = await Promise.all(
      Array.from({ length: 12 }, () => servicio.reservar(regla)),
    );

    expect(esperas.filter((espera) => espera === 0)).toHaveLength(5);
    expect(esperas.filter((espera) => espera > 0)).toHaveLength(7);
    expect(valores()).toEqual({ 'rl:x': 5 });
  });

  it('si una regla no permite, no suma en ninguna', async () => {
    await servicio.reservar(reglas);

    await expect(servicio.reservar(reglas)).resolves.toBe(60);
    expect(valores()).toEqual({ 'rl:a': 1, 'rl:b': 1 });
  });

  it('liberar devuelve el cupo y nunca baja de cero', async () => {
    await servicio.reservar(reglas);
    await servicio.liberar(reglas);

    expect(valores()).toEqual({});
    await servicio.liberar(reglas);
    expect(valores()).toEqual({});
    await expect(servicio.reservar(reglas)).resolves.toBe(0);
    expect(valores()).toEqual({ 'rl:a': 1, 'rl:b': 1 });
  });
});

describe('reglas de límite', () => {
  it('el envío de códigos es 1 por minuto y 5 por hora por email y propósito, sin el email en claro (R4)', () => {
    const hash = createHash('sha256')
      .update('ana@ejemplo.com')
      .digest('hex')
      .slice(0, 32);

    const resultado = reglasEnvioCodigo(' Ana@Ejemplo.com ', 'verify_email');

    expect(resultado).toEqual([
      {
        clave: `rl:codigo:verify_email:${hash}:minuto`,
        limite: 1,
        ventanaSegundos: 60,
      },
      {
        clave: `rl:codigo:verify_email:${hash}:hora`,
        limite: 5,
        ventanaSegundos: 3600,
      },
    ]);
    expect(JSON.stringify(resultado)).not.toContain('ejemplo');
  });

  it('el registro es 10 por hora y la disponibilidad 30 por minuto por IP', () => {
    expect(reglaRegistro('1.2.3.4')).toEqual([
      { clave: 'rl:registro:ip:1.2.3.4', limite: 10, ventanaSegundos: 3600 },
    ]);
    expect(reglaDisponibilidad('1.2.3.4')).toEqual([
      { clave: 'rl:username:ip:1.2.3.4', limite: 30, ventanaSegundos: 60 },
    ]);
  });
});
