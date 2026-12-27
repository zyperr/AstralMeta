import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { Character } from '../entities/character.entity.js';
import { Relic } from '../entities/relics.entity.js';
import { LightCones } from '../lightCones/lightCone.entity.js';
import { RelicMainAffix } from '../relics/relic-main-affix.entity.js';
import { RelicSet } from '../relics/relic-set.entity.js';
import { MAIN_STAT_SLOTS } from './builds.constants.js';
import type { MainStatSlot } from './builds.constants.js';
import { CharacterBuild } from './character-build.entity.js';
import { CharacterMainStat } from './character-main-stat.entity.js';
import { ReplaceBuildsDto } from './dto/replace-builds.dto.js';
import { characterStatsAt80 } from './utils/build-impact.js';
import type { BaseStats } from './utils/build-impact.js';
import {
  findDuplicateEntries,
  groupBuilds,
  groupRelicPieces,
  type BuildsResult,
  type LightConeSource,
  type RelicSetSource,
} from './utils/build-groups.js';
import {
  MAIN_STAT_RARITY,
  buildSlotOptions,
  resolveSlotGroups,
  validateMainStats,
} from './utils/main-stats.js';
import type {
  MainAffixOption,
  SelectedMainStats,
  SlotOptions,
} from './utils/main-stats.js';

/** Datos del personaje necesarios para calcular el impacto de las recomendaciones. */
export interface BuildCharacter {
  id: number;
  element: string | null;
  promotions: Parameters<typeof characterStatsAt80>[0];
}

/** Estadísticas principales que admite una ranura, sin los valores de cálculo. */
export interface MainStatSlotOptions {
  slot: MainStatSlot;
  options: Pick<MainAffixOption, 'property' | 'name' | 'is_percent'>[];
}

/** Build del panel: la lectura pública más los mensajes de los datos guardados que omite (R21). */
export interface AdminBuildsResult extends BuildsResult {
  issues: string[];
}

/** Principales cargadas en el body como listas, sin las ranuras vacías ni textos vacíos. */
function pickMainStats(
  mainStats:
    | Partial<
        Record<(typeof MAIN_STAT_SLOTS)[number], string | string[] | null>
      >
    | undefined,
): SelectedMainStats {
  const selected: SelectedMainStats = {};
  for (const slot of MAIN_STAT_SLOTS) {
    const raw = mainStats?.[slot];
    if (raw === undefined || raw === null) continue;
    const properties = (Array.isArray(raw) ? raw : [raw]).filter(
      (property) => typeof property === 'string' && property !== '',
    );
    if (properties.length > 0) selected[slot] = properties;
  }
  return selected;
}

@Injectable()
export class BuildsService {
  private readonly logger = new Logger(BuildsService.name);

  constructor(
    @InjectRepository(CharacterBuild)
    private readonly buildRepo: Repository<CharacterBuild>,
    @InjectRepository(Character)
    private readonly characterRepo: Repository<Character>,
    @InjectRepository(LightCones)
    private readonly lightConeRepo: Repository<LightCones>,
    @InjectRepository(RelicSet)
    private readonly relicSetRepo: Repository<RelicSet>,
    @InjectRepository(Relic)
    private readonly relicRepo: Repository<Relic>,
    @InjectRepository(CharacterMainStat)
    private readonly mainStatRepo: Repository<CharacterMainStat>,
    @InjectRepository(RelicMainAffix)
    private readonly mainAffixRepo: Repository<RelicMainAffix>,
    private readonly dataSource: DataSource,
  ) {}

  async getForCharacter(character: BuildCharacter): Promise<BuildsResult> {
    const stats: BaseStats | null = characterStatsAt80(character.promotions);
    const characterInfo = { element: character.element, stats };

    const rows = await this.buildRepo.find({
      where: { character_id: character.id },
    });
    if (rows.length === 0) {
      return groupBuilds({
        rows: [],
        lightCones: new Map(),
        relicSets: new Map(),
        character: characterInfo,
      }).builds;
    }

    const coneIds = rows
      .filter((row) => row.kind === 'light_cone')
      .map((row) => row.item_id);
    const setIds = rows
      .filter((row) => row.kind !== 'light_cone')
      .map((row) => row.item_id);

    const [cones, sets, pieces, mainStatRows, slotOptions] = await Promise.all([
      coneIds.length > 0
        ? this.lightConeRepo.find({
            select: {
              id: true,
              name: true,
              rarity: true,
              path: true,
              icon: true,
              preview: true,
              portrait: true,
              promotions: true,
            },
            where: { id: In(coneIds) },
          })
        : Promise.resolve([] as LightCones[]),
      setIds.length > 0
        ? this.relicSetRepo.find({ where: { id: In(setIds) } })
        : Promise.resolve([] as RelicSet[]),
      setIds.length > 0
        ? this.relicRepo.find({
            select: {
              id: true,
              setId: true,
              name: true,
              rarity: true,
              type: true,
              icon: true,
            },
            where: { setId: In(setIds) },
          })
        : Promise.resolve([] as Relic[]),
      this.mainStatRepo.find({
        where: { character_id: character.id },
        order: { slot: 'ASC', position: 'ASC' },
      }),
      this.loadSlotOptions(),
    ]);

    const hasOptions = [...slotOptions.values()].some(
      (options) => options.length > 0,
    );
    if (!hasOptions) {
      this.logger.warn(
        'No hay estadísticas principales de reliquias sincronizadas: corré POST /relics/sync',
      );
    }
    const selected: SelectedMainStats = {};
    for (const row of mainStatRows) {
      (selected[row.slot] ??= []).push(row.property);
    }

    const { builds, missing } = groupBuilds({
      rows,
      lightCones: new Map<number, LightConeSource>(
        cones.map((cone) => [cone.id, cone]),
      ),
      relicSets: new Map<number, RelicSetSource>(
        sets.map((set) => [set.id, set]),
      ),
      relicPieces: groupRelicPieces(pieces),
      character: characterInfo,
      mainStats: hasOptions ? { selected, options: slotOptions } : undefined,
    });

    if (missing.length > 0) {
      this.logger.warn(
        `Personaje ${character.id}: recomendaciones que apuntan a ítems inexistentes: ${missing
          .map((item) => `${item.kind} ${item.itemId}`)
          .join(', ')}`,
      );
    }
    return builds;
  }

  /**
   * Lectura del panel (R21): la misma build que la pública más los datos guardados que la lectura
   * omite y que el siguiente `PUT` borraría. El editor bloquea la publicación si `issues` no está vacía.
   */
  async getForAdmin(characterId: number): Promise<AdminBuildsResult> {
    const character = await this.characterRepo.findOne({
      where: { id: characterId },
      relations: { promotions: true },
    });
    if (!character) {
      throw new NotFoundException(
        `No se encontró ningún personaje con el ID ${characterId}`,
      );
    }

    const [builds, buildRows, mainStatRows] = await Promise.all([
      this.getForCharacter(character),
      this.buildRepo.find({ where: { character_id: characterId } }),
      this.mainStatRepo.find({
        where: { character_id: characterId },
        order: { slot: 'ASC', position: 'ASC' },
      }),
    ]);
    if (mainStatRows.length === 0) return { ...builds, issues: [] };
    if (buildRows.length === 0) {
      return {
        ...builds,
        issues: ['Hay estadísticas principales guardadas sin builds'],
      };
    }

    const selected: SelectedMainStats = {};
    for (const row of mainStatRows) {
      (selected[row.slot] ??= []).push(row.property);
    }
    const issues = validateMainStats(selected, await this.loadSlotOptions());
    return { ...builds, issues };
  }

  /** Opciones por ranura elegible, las mismas con las que valida `replaceForCharacter`. */
  async getMainStatOptions(): Promise<MainStatSlotOptions[]> {
    const options = await this.loadSlotOptions();
    return MAIN_STAT_SLOTS.map((slot) => ({
      slot,
      options: (options.get(slot) ?? []).map(
        ({ property, name, is_percent }) => ({ property, name, is_percent }),
      ),
    }));
  }

  /** Reemplaza por completo las recomendaciones de un personaje (lista vacía = sin recomendaciones). */
  async replaceForCharacter(
    characterId: number,
    dto: ReplaceBuildsDto,
  ): Promise<BuildsResult> {
    const errors = findDuplicateEntries(dto.builds);
    if (errors.length > 0) {
      throw new BadRequestException(errors);
    }

    const selected = pickMainStats(dto.mainStats);
    if (Object.keys(selected).length > 0 && dto.builds.length === 0) {
      throw new BadRequestException(
        'No puedes cargar estadísticas principales sin builds',
      );
    }

    const exists = await this.characterRepo.exists({
      where: { id: characterId },
    });
    if (!exists) {
      throw new NotFoundException(
        `No se encontró ningún personaje con el ID ${characterId}`,
      );
    }

    await this.validateItems(dto);
    await this.validateMainStats(selected);

    await this.dataSource.transaction(async (manager) => {
      await manager.delete(CharacterBuild, { character_id: characterId });
      await manager.delete(CharacterMainStat, { character_id: characterId });
      const mainStatRows = MAIN_STAT_SLOTS.flatMap((slot) => {
        return (selected[slot] ?? []).map((property, index) =>
          manager.create(CharacterMainStat, {
            character_id: characterId,
            slot,
            property,
            position: index + 1,
          }),
        );
      });
      if (mainStatRows.length > 0) {
        await manager.save(CharacterMainStat, mainStatRows);
      }
      if (dto.builds.length === 0) return;
      await manager.save(
        CharacterBuild,
        dto.builds.map((entry) =>
          manager.create(CharacterBuild, {
            character_id: characterId,
            kind: entry.kind,
            item_id: entry.itemId,
            priority: entry.priority,
            position: entry.position,
            note: entry.note ?? null,
            patch: dto.patch ?? null,
          }),
        ),
      );
    });

    const character = await this.characterRepo.findOne({
      where: { id: characterId },
      relations: { promotions: true },
    });
    if (!character) {
      throw new NotFoundException(
        `No se encontró ningún personaje con el ID ${characterId}`,
      );
    }
    return this.getForCharacter(character);
  }

  /**
   * Opciones de estadística principal por ranura: el grupo de afijos que usan las reliquias de 5★
   * y sus afijos. Vacío si todavía no se sincronizaron reliquias ni afijos.
   */
  private async loadSlotOptions(): Promise<SlotOptions> {
    const relics = await this.relicRepo.find({
      select: { type: true, rarity: true, mainAffixId: true },
      where: { rarity: MAIN_STAT_RARITY },
    });
    const groups = resolveSlotGroups(relics, MAIN_STAT_RARITY);
    const groupIds = [...new Set(groups.values())];
    if (groupIds.length === 0) return new Map();

    const affixes = await this.mainAffixRepo.find({
      where: { group_id: In(groupIds) },
    });
    return buildSlotOptions(groups, affixes);
  }

  /** Comprueba que las principales elegidas existan en su ranura (400 con las opciones válidas). */
  private async validateMainStats(selected: SelectedMainStats): Promise<void> {
    if (Object.keys(selected).length === 0) return;
    const errors = validateMainStats(selected, await this.loadSlotOptions());
    if (errors.length > 0) {
      throw new BadRequestException(errors.join('; '));
    }
  }

  /** Comprueba que los conos y sets existan y que cada set esté en el tipo correcto. */
  private async validateItems(dto: ReplaceBuildsDto): Promise<void> {
    const coneIds = [
      ...new Set(
        dto.builds.filter((b) => b.kind === 'light_cone').map((b) => b.itemId),
      ),
    ];
    const setIds = [
      ...new Set(
        dto.builds.filter((b) => b.kind !== 'light_cone').map((b) => b.itemId),
      ),
    ];

    if (coneIds.length > 0) {
      const found = await this.lightConeRepo.find({
        select: { id: true },
        where: { id: In(coneIds) },
      });
      const foundIds = new Set(found.map((cone) => cone.id));
      const missing = coneIds.filter((id) => !foundIds.has(id));
      if (missing.length > 0) {
        throw new BadRequestException(
          `No existen conos de luz con los ID: ${missing.join(', ')}`,
        );
      }
    }

    if (setIds.length > 0) {
      const found = await this.relicSetRepo.find({
        select: { id: true, is_planar: true },
        where: { id: In(setIds) },
      });
      const byId = new Map(found.map((set) => [set.id, set]));
      const missing = setIds.filter((id) => !byId.has(id));
      if (missing.length > 0) {
        throw new BadRequestException(
          `No existen sets de reliquias con los ID: ${missing.join(', ')}`,
        );
      }

      const errors: string[] = [];
      for (const entry of dto.builds) {
        if (entry.kind === 'light_cone') continue;
        const set = byId.get(entry.itemId);
        if (!set) continue;
        if (entry.kind === 'relic_set' && set.is_planar) {
          errors.push(
            `El set ${set.id} es un ornamento planetario: usa kind "planar"`,
          );
        } else if (entry.kind === 'planar' && !set.is_planar) {
          errors.push(
            `El set ${set.id} no es un ornamento planetario: usa kind "relic_set"`,
          );
        }
      }
      if (errors.length > 0) {
        throw new BadRequestException(errors.join('; '));
      }
    }
  }
}
