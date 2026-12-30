import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import type { RequestAutenticada } from '../auth/auth.types.js';
import { CharacterIdParamDto, LinkUidDto } from './dto/game-account.dto.js';
import { conEspera } from './game-account.constants.js';
import { GameAccountService } from './game-account.service.js';

/**
 * UID del juego del jugador (US-16). Todas las rutas exigen sesión, de
 * cualquier rol, y trabajan solo sobre `request.user.id`.
 */
@Controller('game-account')
export class GameAccountController {
  constructor(private readonly cuenta: GameAccountService) {}

  @Get()
  ver(@Req() request: RequestAutenticada) {
    return this.cuenta.ver(request.user!.id);
  }

  @Post('link')
  @HttpCode(HttpStatus.OK)
  vincular(
    @Req() request: RequestAutenticada,
    @Body() { uid }: LinkUidDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    return conEspera(response, () =>
      this.cuenta.vincular(request.user!.id, uid),
    );
  }

  @Post('verify')
  @HttpCode(HttpStatus.OK)
  verificar(
    @Req() request: RequestAutenticada,
    @Res({ passthrough: true }) response: Response,
  ) {
    return conEspera(response, () => this.cuenta.verificar(request.user!.id));
  }

  @Post('sync')
  @HttpCode(HttpStatus.OK)
  sincronizar(
    @Req() request: RequestAutenticada,
    @Res({ passthrough: true }) response: Response,
  ) {
    return conEspera(response, () => this.cuenta.sincronizar(request.user!.id));
  }

  @Post('conflicts/:characterId')
  @HttpCode(HttpStatus.OK)
  async resolverConflicto(
    @Req() request: RequestAutenticada,
    @Param() { characterId }: CharacterIdParamDto,
  ) {
    return {
      personaje: await this.cuenta.resolverConflicto(
        request.user!.id,
        characterId,
      ),
    };
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  async desvincular(@Req() request: RequestAutenticada): Promise<void> {
    await this.cuenta.desvincular(request.user!.id);
  }
}
