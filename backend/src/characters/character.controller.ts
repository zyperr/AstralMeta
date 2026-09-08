import { Controller, Get, Post, Body, Param } from '@nestjs/common';
import { CharacterService } from './character.service.js';

@Controller('characters')
export class CharacterController {
  constructor(private readonly characterService: CharacterService) {}

  @Post('sync')
  async syncData() {
    return this.characterService.syncCharactersFromApi();
  }
}
