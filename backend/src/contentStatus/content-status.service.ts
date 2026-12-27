import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CharacterBuild } from '../builds/character-build.entity.js';
import { Character } from '../entities/character.entity.js';
import { CharacterSummary } from '../summaries/character-summary.entity.js';
import { CharacterTier } from '../tiers/character-tier.entity.js';
import { buildTierStatus } from './utils/tier-status.js';
import type { TierGroupRow, TierStatus } from './utils/tier-status.js';

export interface CharacterContentStatus {
  id: number;
  name: string;
  rarity: number;
  element: string;
  path: string;
  icon: string;
  has_build: boolean;
  has_summary: boolean;
}

export interface ContentStatus {
  tiers: TierStatus[];
  characters: CharacterContentStatus[];
}

/** Qué contenido curado está cargado y qué falta, para el panel de administración. */
@Injectable()
export class ContentStatusService {
  constructor(
    @InjectRepository(CharacterTier)
    private readonly tierRepo: Repository<CharacterTier>,
    @InjectRepository(Character)
    private readonly characterRepo: Repository<Character>,
    @InjectRepository(CharacterBuild)
    private readonly buildRepo: Repository<CharacterBuild>,
    @InjectRepository(CharacterSummary)
    private readonly summaryRepo: Repository<CharacterSummary>,
  ) {}

  // Siempre cuatro consultas, sin importar cuántos personajes haya.
  async getStatus(): Promise<ContentStatus> {
    const [tierGroups, characters, builds, summaries] = await Promise.all([
      this.tierRepo
        .createQueryBuilder('tier')
        .select('tier.mode', 'mode')
        .addSelect('tier.tier', 'tier')
        .addSelect('tier.patch', 'patch')
        .addSelect('COUNT(*)::int', 'count')
        .addSelect('MAX(tier.updated_at)', 'updated_at')
        .groupBy('tier.mode')
        .addGroupBy('tier.tier')
        .addGroupBy('tier.patch')
        .getRawMany<TierGroupRow>(),
      this.characterRepo.find({
        select: {
          id: true,
          name: true,
          rarity: true,
          element: true,
          path: true,
          icon: true,
        },
        order: { id: 'DESC' },
      }),
      this.buildRepo
        .createQueryBuilder('build')
        .select('build.character_id', 'character_id')
        .distinct(true)
        .getRawMany<{ character_id: number }>(),
      this.summaryRepo.find({ select: { character_id: true } }),
    ]);

    const withBuild = new Set(builds.map((row) => row.character_id));
    const withSummary = new Set(summaries.map((row) => row.character_id));

    return {
      tiers: buildTierStatus(tierGroups),
      characters: characters.map(
        ({ id, name, rarity, element, path, icon }) => ({
          id,
          name,
          rarity,
          element,
          path,
          icon,
          has_build: withBuild.has(id),
          has_summary: withSummary.has(id),
        }),
      ),
    };
  }
}
