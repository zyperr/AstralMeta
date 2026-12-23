import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Character } from '../entities/character.entity.js';
import { CharacterTier } from './character-tier.entity.js';
import { ReplaceTiersDto } from './dto/replace-tiers.dto.js';
import { TIER_MODES } from './tier.constants.js';
import type { TierMode } from './tier.constants.js';
import {
  groupTierRows,
  validateTierEntries,
  type TierModeList,
} from './utils/tier-groups.js';

@Injectable()
export class TiersService {
  constructor(
    @InjectRepository(CharacterTier)
    private readonly tierRepo: Repository<CharacterTier>,
    @InjectRepository(Character)
    private readonly characterRepo: Repository<Character>,
    private readonly dataSource: DataSource,
  ) {}

  async getTiers(mode?: TierMode): Promise<TierModeList[]> {
    const rows = await this.tierRepo.find({
      relations: { character: true },
      select: {
        id: true,
        mode: true,
        tier: true,
        position: true,
        patch: true,
        updated_at: true,
        character: {
          id: true,
          name: true,
          rarity: true,
          element: true,
          path: true,
          icon: true,
          preview: true,
        },
      },
      where: mode ? { mode } : undefined,
    });
    return groupTierRows(rows, mode ? [mode] : [...TIER_MODES]);
  }

  /** Reemplaza por completo la tier list de un modo (lista vacía = modo sin datos). */
  async replaceMode(
    mode: TierMode,
    dto: ReplaceTiersDto,
  ): Promise<TierModeList> {
    const errors = validateTierEntries(dto.entries);
    if (errors.length > 0) {
      throw new BadRequestException(errors);
    }

    const ids = [...new Set(dto.entries.map((entry) => entry.characterId))];
    if (ids.length > 0) {
      const found = await this.characterRepo.find({
        select: { id: true },
        where: { id: In(ids) },
      });
      const foundIds = new Set(found.map((character) => character.id));
      const missing = ids.filter((id) => !foundIds.has(id));
      if (missing.length > 0) {
        throw new NotFoundException(
          `No se encontraron personajes con los ID: ${missing.join(', ')}`,
        );
      }
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.delete(CharacterTier, { mode });
      if (dto.entries.length === 0) return;
      await manager.save(
        CharacterTier,
        dto.entries.map((entry) =>
          manager.create(CharacterTier, {
            character_id: entry.characterId,
            mode,
            tier: entry.tier,
            position: entry.position,
            patch: dto.patch,
          }),
        ),
      );
    });

    return (await this.getTiers(mode))[0];
  }
}
