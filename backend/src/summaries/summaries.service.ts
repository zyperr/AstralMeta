import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Character } from '../entities/character.entity.js';
import { CharacterSummary } from './character-summary.entity.js';
import { ReplaceSummaryDto } from './dto/replace-summary.dto.js';

/** Resumen de un personaje tal como lo devuelve la API. */
export interface CharacterSummaryView {
  pros: string[];
  cons: string[];
  patch: string;
  updated_at: Date;
}

@Injectable()
export class SummariesService {
  constructor(
    @InjectRepository(CharacterSummary)
    private readonly summaryRepo: Repository<CharacterSummary>,
    @InjectRepository(Character)
    private readonly characterRepo: Repository<Character>,
  ) {}

  async getForCharacter(
    characterId: number,
  ): Promise<CharacterSummaryView | null> {
    const row = await this.summaryRepo.findOne({
      where: { character_id: characterId },
    });
    if (!row) return null;
    const { pros, cons, patch, updated_at } = row;
    return { pros, cons, patch, updated_at };
  }

  /** Reemplaza por completo el resumen de un personaje (pros y cons vacíos = sin resumen). */
  async replaceForCharacter(
    characterId: number,
    dto: ReplaceSummaryDto,
  ): Promise<CharacterSummaryView | null> {
    const exists = await this.characterRepo.exists({
      where: { id: characterId },
    });
    if (!exists) {
      throw new NotFoundException(
        `No se encontró ningún personaje con el ID ${characterId}`,
      );
    }

    const { pros, cons, patch } = dto;
    if (pros.length === 0 && cons.length === 0) {
      await this.summaryRepo.delete({ character_id: characterId });
      return null;
    }

    // Una sola sentencia (INSERT ... ON CONFLICT): dos cargas simultáneas no chocan.
    await this.summaryRepo.upsert(
      { character_id: characterId, pros, cons, patch },
      ['character_id'],
    );
    return this.getForCharacter(characterId);
  }
}
