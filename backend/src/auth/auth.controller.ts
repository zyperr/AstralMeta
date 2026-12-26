import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { COOKIE_SESION, DURACION_SESION_SEGUNDOS } from './auth.constants.js';
import { AuthService } from './auth.service.js';
import type { RequestAutenticada } from './auth.types.js';
import { LoginDto } from './dto/login.dto.js';
import { LoginRateLimitGuard } from './login-rate-limit.guard.js';
import { Public } from './public.decorator.js';
import { opcionesCookieSesion } from './session-cookie.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @UseGuards(LoginRateLimitGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() { email, password }: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { token, usuario } = await this.auth.iniciarSesion(email, password);
    response.cookie(COOKIE_SESION, token, {
      ...opcionesCookieSesion(this.config),
      maxAge: DURACION_SESION_SEGUNDOS * 1000,
    });
    return usuario;
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: RequestAutenticada,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.cerrarSesion(request.sesion!);
    // Solo si el token quedó anulado: si falla, la sesión sigue abierta.
    response.clearCookie(COOKIE_SESION, opcionesCookieSesion(this.config));
  }

  @Get('me')
  me(@Req() request: RequestAutenticada) {
    return request.user;
  }
}
