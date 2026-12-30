import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { COOKIE_SESION } from '../auth/auth.constants.js';
import { obtenerIpCliente } from '../auth/client-ip.js';
import { Public } from '../auth/public.decorator.js';
import { emitirCookieSesion } from '../auth/session-cookie.js';
import { conRetryAfter } from '../registro/limite-excedido.exception.js';
import {
  CallbackOAuthDto,
  CompleteOAuthDto,
  ProviderParamDto,
  StartOAuthDto,
} from './dto/oauth.dto.js';
import { OAuthService } from './oauth.service.js';

/**
 * Google y Discord (US-24). Rutas públicas que llama solo el servidor de Next;
 * el inicio para vincular comprueba la sesión en el servicio.
 */
@Controller('auth/oauth')
export class OAuthController {
  constructor(
    private readonly oauth: OAuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post(':provider/start')
  @HttpCode(HttpStatus.OK)
  start(
    @Param() { provider }: ProviderParamDto,
    @Body() { modo }: StartOAuthDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const cookies = request.cookies as Record<string, unknown> | undefined;
    return conRetryAfter(response, () =>
      this.oauth.iniciar(
        provider,
        modo,
        obtenerIpCliente(request, this.config.get<string>('WEB_PROXY_SECRET')),
        cookies?.[COOKIE_SESION],
      ),
    );
  }

  @Public()
  @Post(':provider/callback')
  @HttpCode(HttpStatus.OK)
  async callback(
    @Param() { provider }: ProviderParamDto,
    @Body() { code, state, vinculo }: CallbackOAuthDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const resultado = await this.oauth.callback(provider, code, state, vinculo);
    if (resultado.resultado !== 'sesion') return resultado;
    const { token, duracionSegundos } = resultado.sesion;
    emitirCookieSesion(response, this.config, token, duracionSegundos);
    return { resultado: 'sesion' };
  }

  @Public()
  @Post('complete')
  @HttpCode(HttpStatus.OK)
  async complete(
    @Body() { pendiente, username }: CompleteOAuthDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { token, usuario, duracionSegundos } = await this.oauth.completar(
      pendiente,
      username,
    );
    emitirCookieSesion(response, this.config, token, duracionSegundos);
    return usuario;
  }
}
