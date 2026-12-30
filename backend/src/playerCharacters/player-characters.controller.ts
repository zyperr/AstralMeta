import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Req,
} from '@nestjs/common';
import type { RequestAutenticada } from '../auth/auth.types.js';
import { CharacterIdParamDto } from './dto/game-account.dto.js';
import { PlayerCharactersService } from './player-characters.service.js';

/** Personajes guardados del jugador (US-16). Solo los ve su dueño (R22). */
@Controller('player-characters')
export class PlayerCharactersController {
  constructor(private readonly personajes: PlayerCharactersService) {}

  @Get()
  listar(@Req() request: RequestAutenticada) {
    return this.personajes.listar(request.user!.id);
  }

  @Delete(':characterId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async quitar(
    @Req() request: RequestAutenticada,
    @Param() { characterId }: CharacterIdParamDto,
  ): Promise<void> {
    await this.personajes.quitar(request.user!.id, characterId);
  }
}
