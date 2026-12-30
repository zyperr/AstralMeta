import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { obtenerIpCliente } from '../auth/client-ip.js';
import { Public } from '../auth/public.decorator.js';
import { emitirCookieSesion } from '../auth/session-cookie.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ResendCodeDto } from './dto/resend-code.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { UsernameAvailableQueryDto } from './dto/username-available.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';
import { conRetryAfter } from './limite-excedido.exception.js';
import {
  CODIGO_CONTRASENA_ENVIADO,
  CODIGO_ENVIADO,
} from './registro.constants.js';
import { RegistroService } from './registro.service.js';

@Controller('auth')
export class RegistroController {
  constructor(
    private readonly registro: RegistroService,
    private readonly config: ConfigService,
  ) {}

  /** Siempre la misma respuesta, tenga o no cuenta el email (R6). */
  @Public()
  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  async register(
    @Body() datos: RegisterDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    await conRetryAfter(response, () =>
      this.registro.registrar(datos, this.ip(request)),
    );
    return { mensaje: CODIGO_ENVIADO };
  }

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(
    @Body() { email, codigo, password, username }: VerifyEmailDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { token, usuario, duracionSegundos } = await conRetryAfter(
      response,
      () =>
        this.registro.verificar(
          email,
          codigo,
          password,
          username,
          this.ip(request),
        ),
    );
    emitirCookieSesion(response, this.config, token, duracionSegundos);
    return usuario;
  }

  @Public()
  @Post('verify-email/resend')
  @HttpCode(HttpStatus.ACCEPTED)
  async resend(
    @Body() { email }: ResendCodeDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    await conRetryAfter(response, () => this.registro.reenviar(email));
    return { mensaje: CODIGO_ENVIADO };
  }

  /** Siempre la misma respuesta, tenga o no cuenta el email (R22). */
  @Public()
  @Post('password/forgot')
  @HttpCode(HttpStatus.ACCEPTED)
  async forgotPassword(
    @Body() { email }: ForgotPasswordDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    await conRetryAfter(response, () =>
      this.registro.pedirCodigoContrasena(email),
    );
    return { mensaje: CODIGO_CONTRASENA_ENVIADO };
  }

  /** Sin cookie: después de cambiarla, el usuario inicia sesión de nuevo (R23). */
  @Public()
  @Post('password/reset')
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(
    @Body() { email, codigo, password }: ResetPasswordDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await conRetryAfter(response, () =>
      this.registro.restablecerContrasena(
        email,
        codigo,
        password,
        this.ip(request),
      ),
    );
  }

  @Public()
  @Get('username-available')
  usernameAvailable(
    @Query() { u }: UsernameAvailableQueryDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    return conRetryAfter(response, () =>
      this.registro.usernameDisponible(u, this.ip(request)),
    );
  }

  private ip(request: Request): string {
    return obtenerIpCliente(
      request,
      this.config.get<string>('WEB_PROXY_SECRET'),
    );
  }
}
