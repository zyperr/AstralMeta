import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient } from 'redis';

const ESPERA_MAXIMA_CIERRE_MS = 1000;

export class RedisNoDisponibleError extends Error {
  constructor(opciones?: ErrorOptions) {
    super('Redis no está disponible', opciones);
    this.name = 'RedisNoDisponibleError';
  }
}

// Nunca devuelve `false` ni un Error: el cliente no debe dejar de reintentar.
function esperaDeReconexion(intentos: number): number {
  const base = Math.min(100 * 2 ** intentos, 2800);
  return base + Math.floor(Math.random() * 200);
}

function crearCliente(url: string) {
  return createClient({
    url,
    // Sin cola offline las peticiones fallan al momento en vez de acumularse.
    disableOfflineQueue: true,
    commandsQueueMaxLength: 1000,
    // rejectInFlight hace que el timeout cubra también los comandos ya enviados.
    commandOptions: { timeout: 500, rejectInFlight: true },
    socket: { connectTimeout: 2000, reconnectStrategy: esperaDeReconexion },
  });
}

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly cliente?: ReturnType<typeof crearCliente>;
  private conexionPerdida = false;
  private cerrando = false;

  constructor(config: ConfigService) {
    const url =
      config.get<string>('REDIS_URL')?.trim() ||
      `redis://127.0.0.1:${config.get<string>('REDIS_PORT') || 6379}`;

    try {
      this.cliente = crearCliente(url);
    } catch {
      // No se registra el error: el de Node incluye la URL con sus credenciales.
      this.logger.error('REDIS_URL no es válida');
      return;
    }

    // Sin un listener de 'error' el proceso se cae.
    this.cliente.on('error', (error: unknown) => this.registrarPerdida(error));
    this.cliente.on('ready', () => this.registrarRecuperacion());
  }

  onModuleInit(): void {
    // No se espera: el backend tiene que arrancar aunque Redis esté caído.
    void this.cliente
      ?.connect()
      .catch((error: unknown) => this.registrarPerdida(error));
  }

  async onModuleDestroy(): Promise<void> {
    const cliente = this.cliente;
    if (!cliente) return;
    this.cerrando = true;

    if (!cliente.isReady) {
      cliente.destroy();
      return;
    }

    let temporizador: NodeJS.Timeout | undefined;
    const agotado = new Promise<boolean>((resolve) => {
      temporizador = setTimeout(() => resolve(false), ESPERA_MAXIMA_CIERRE_MS);
    });
    try {
      const cerrado = await Promise.race([
        cliente.close().then(() => true),
        agotado,
      ]);
      if (!cerrado) cliente.destroy();
    } catch {
      cliente.destroy();
    } finally {
      clearTimeout(temporizador);
    }
  }

  evaluar(
    script: string,
    claves: string[],
    argumentos: string[],
  ): Promise<unknown> {
    return this.ejecutar((cliente) =>
      cliente.eval(script, { keys: claves, arguments: argumentos }),
    );
  }

  async guardarConVencimiento(
    clave: string,
    valor: string,
    segundos: number,
  ): Promise<void> {
    if (!Number.isSafeInteger(segundos) || segundos <= 0) {
      throw new RangeError('El vencimiento debe ser un entero positivo');
    }
    await this.ejecutar((cliente) =>
      cliente.set(clave, valor, {
        expiration: { type: 'EX', value: segundos },
      }),
    );
  }

  async existe(clave: string): Promise<boolean> {
    const cantidad = await this.ejecutar((cliente) => cliente.exists(clave));
    return Number(cantidad) > 0;
  }

  // Nunca hay un valor por defecto: quien llama decide qué hacer sin Redis.
  private async ejecutar<T>(
    operacion: (cliente: ReturnType<typeof crearCliente>) => Promise<T>,
  ): Promise<T> {
    if (!this.cliente) {
      throw new RedisNoDisponibleError({
        cause: new Error('REDIS_URL no es válida'),
      });
    }
    try {
      return await operacion(this.cliente);
    } catch (error) {
      throw new RedisNoDisponibleError({ cause: error });
    }
  }

  private registrarPerdida(error: unknown): void {
    if (this.conexionPerdida || this.cerrando) return;
    this.conexionPerdida = true;
    const { code, name } = error as { code?: string; name?: string };
    // Solo el código o el nombre: el mensaje puede incluir datos de conexión.
    this.logger.warn(`Se perdió la conexión con Redis (${code ?? name})`);
  }

  private registrarRecuperacion(): void {
    if (!this.conexionPerdida) return;
    this.conexionPerdida = false;
    this.logger.log('Se recuperó la conexión con Redis');
  }
}
