import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { COOKIE_SESION } from '../auth/auth.constants.js';
import type { RequestAutenticada } from '../auth/auth.types.js';
import {
  emitirCookieSesion,
  opcionesCookieSesion,
} from '../auth/session-cookie.js';
import { ProviderParamDto } from '../oauth/dto/oauth.dto.js';
import { conRetryAfter } from '../registro/limite-excedido.exception.js';
import { CODIGO_ENVIADO } from '../registro/registro.constants.js';
import { CuentaService } from './cuenta.service.js';
import {
  BorrarCuentaDto,
  CambiarContrasenaDto,
  CambiarUsernameDto,
  ConfirmarIdentidadDto,
} from './dto/cuenta.dto.js';

/**
 * Cuenta del jugador (US-24, T6). Todas las rutas exigen sesión, de cualquier
 * rol; las reglas para admin (R33, R37) las aplica el servicio.
 */
@Controller('account')
export class CuentaController {
  constructor(
    private readonly cuenta: CuentaService,
    private readonly config: ConfigService,
  ) {}

  @Get()
  ver(@Req() request: RequestAutenticada) {
    return this.cuenta.ver(request.user!.id, request.sesion!.jti);
  }

  /** Confirma con la contraseña que esta sesión es la dueña (B-004). */
  @Post('confirm')
  @HttpCode(HttpStatus.NO_CONTENT)
  async confirmar(
    @Req() request: RequestAutenticada,
    @Body() { password }: ConfirmarIdentidadDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await conRetryAfter(response, () =>
      this.cuenta.confirmarIdentidad(
        request.user!.id,
        request.sesion!.jti,
        password,
      ),
    );
  }

  @Patch('username')
  cambiarUsername(
    @Req() request: RequestAutenticada,
    @Body() { username }: CambiarUsernameDto,
  ) {
    return this.cuenta.cambiarUsername(
      request.user!.id,
      request.sesion!.jti,
      username,
    );
  }

  @Post('password/codigo')
  @HttpCode(HttpStatus.ACCEPTED)
  async pedirCodigo(
    @Req() request: RequestAutenticada,
    @Res({ passthrough: true }) response: Response,
  ) {
    await conRetryAfter(response, () =>
      this.cuenta.pedirCodigoContrasena(request.user!.id),
    );
    return { mensaje: CODIGO_ENVIADO };
  }

  /** Vuelve a emitir la cookie de esta sesión: las demás quedan cerradas (R28). */
  @Put('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async cambiarContrasena(
    @Req() request: RequestAutenticada,
    @Body() datos: CambiarContrasenaDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const { token, duracionSegundos } = await conRetryAfter(response, () =>
      this.cuenta.cambiarContrasena(request.user!.id, request.sesion!, datos),
    );
    emitirCookieSesion(response, this.config, token, duracionSegundos);
  }

  @Delete('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async quitarContrasena(@Req() request: RequestAutenticada): Promise<void> {
    await this.cuenta.quitarContrasena(request.user!.id, request.sesion!.jti);
  }

  @Delete('identities/:provider')
  @HttpCode(HttpStatus.NO_CONTENT)
  async quitarIdentidad(
    @Req() request: RequestAutenticada,
    @Param() { provider }: ProviderParamDto,
  ): Promise<void> {
    await this.cuenta.quitarIdentidad(
      request.user!.id,
      request.sesion!.jti,
      provider,
    );
  }

  /** Programa el borrado y borra la cookie: todas las sesiones quedan cerradas (R30). */
  @Post('delete')
  @HttpCode(HttpStatus.OK)
  async borrar(
    @Req() request: RequestAutenticada,
    @Body() { username, password }: BorrarCuentaDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const resultado = await conRetryAfter(response, () =>
      this.cuenta.borrar(
        request.user!.id,
        request.sesion!.jti,
        username,
        password,
      ),
    );
    response.clearCookie(COOKIE_SESION, opcionesCookieSesion(this.config));
    return resultado;
  }

  @Post('delete/cancel')
  @HttpCode(HttpStatus.NO_CONTENT)
  async cancelarBorrado(@Req() request: RequestAutenticada): Promise<void> {
    await this.cuenta.cancelarBorrado(request.user!.id);
  }
}
