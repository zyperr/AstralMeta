import { randomUUID } from 'node:crypto';
import {
  Injectable,
  Logger,
  OnModuleInit,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  DURACION_SESION_SEGUNDOS,
  SERVICIO_NO_DISPONIBLE,
  SESION_INVALIDA,
} from './auth.constants.js';

const ALGORITMO = 'HS256';
const EMISOR = 'astralmeta-api';
const AUDIENCIA = 'astralmeta-web';
const LARGO_MINIMO_SECRETO = 32;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type ClaimsSesion = {
  sub: string;
  ver: number;
  jti: string;
  exp: number;
};

const esUuid = (valor: unknown): valor is string =>
  typeof valor === 'string' && UUID.test(valor);

function tieneForma(claims: Record<string, unknown>): boolean {
  const { sub, ver, jti, exp } = claims;
  return (
    esUuid(sub) &&
    esUuid(jti) &&
    Number.isSafeInteger(ver) &&
    (ver as number) >= 1 &&
    Number.isSafeInteger(exp)
  );
}

/** Firma y verifica el JWT de sesión. No lleva rol ni email. */
@Injectable()
export class SessionTokenService implements OnModuleInit {
  private readonly logger = new Logger(SessionTokenService.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    if (this.secreto()) return;
    this.logger.warn(
      `JWT_SECRET falta o tiene menos de ${LARGO_MINIMO_SECRETO} caracteres: el inicio de sesión y las rutas con sesión responden 503`,
    );
  }

  /** 503 si falta configurar el secreto: no es un problema del token. */
  comprobarConfiguracion(): void {
    this.exigirSecreto();
  }

  async firmar(
    sub: string,
    ver: number,
    segundos: number = DURACION_SESION_SEGUNDOS,
  ): Promise<string> {
    return this.jwt.signAsync(
      { ver },
      {
        secret: this.exigirSecreto(),
        algorithm: ALGORITMO,
        issuer: EMISOR,
        audience: AUDIENCIA,
        subject: sub,
        jwtid: randomUUID(),
        expiresIn: segundos,
      },
    );
  }

  async verificar(token: string): Promise<ClaimsSesion> {
    const secret = this.exigirSecreto();
    let claims: Record<string, unknown>;
    try {
      claims = await this.jwt.verifyAsync(token, {
        secret,
        algorithms: [ALGORITMO],
        issuer: EMISOR,
        audience: AUDIENCIA,
      });
    } catch {
      throw new UnauthorizedException(SESION_INVALIDA);
    }
    if (!tieneForma(claims)) {
      throw new UnauthorizedException(SESION_INVALIDA);
    }
    const { sub, ver, jti, exp } = claims as ClaimsSesion;
    return { sub, ver, jti, exp };
  }

  private secreto(): string | undefined {
    const valor = this.config.get<string>('JWT_SECRET')?.trim();
    return valor && valor.length >= LARGO_MINIMO_SECRETO ? valor : undefined;
  }

  private exigirSecreto(): string {
    const valor = this.secreto();
    if (!valor) throw new ServiceUnavailableException(SERVICIO_NO_DISPONIBLE);
    return valor;
  }
}
