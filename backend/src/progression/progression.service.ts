import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { DimbreathService } from '../dimbreath/dimbreath.service.js';
import { Item } from '../entities/items.entity.js';
import { toStarRailResUrl } from '../common/star-rail-res.js';
import type {
  DimbreathAvatarExpItemRow,
  DimbreathExpTypeRow,
} from '../interfaces/api_interfaces/dimbreath.interfaces.js';
import { ExpLevel } from './entities/exp-level.entity.js';
import { ExpMaterial } from './entities/exp-material.entity.js';
import { parseAvatarExpItems, parseExpTypeRows } from './utils/exp-parsers.js';

@Injectable()
export class ProgressionService {
  private readonly logger = new Logger(ProgressionService.name);

  constructor(
    @InjectRepository(ExpLevel)
    private readonly levelRepo: Repository<ExpLevel>,
    @InjectRepository(ExpMaterial)
    private readonly materialRepo: Repository<ExpMaterial>,
    @InjectRepository(Item)
    private readonly itemRepo: Repository<Item>,
    private readonly dimbreath: DimbreathService,
  ) {}

  async syncFromDimbreath() {
    const [expTypeRaw, expItemsRaw] = await Promise.all([
      this.dimbreath.fetchExcel<DimbreathExpTypeRow[]>('ExpType.json'),
      this.dimbreath.fetchExcel<DimbreathAvatarExpItemRow[]>(
        'AvatarExpItemConfig.json',
      ),
    ]);

    const levels = parseExpTypeRows(expTypeRaw);
    const materials = parseAvatarExpItems(expItemsRaw);

    if (!levels || !materials) {
      const faltan = [
        !levels ? 'ExpType.json' : null,
        !materials ? 'AvatarExpItemConfig.json' : null,
      ]
        .filter(Boolean)
        .join(', ');
      throw new HttpException(
        `No se pudieron descargar los datos de progresión de Dimbreath (${faltan})`,
        HttpStatus.BAD_GATEWAY,
      );
    }

    // Evita romper la FK: solo se guardan libros cuyo ítem exista en `items`.
    const existing = materials.length
      ? await this.itemRepo.find({
          select: { id: true },
          where: { id: In(materials.map((m) => m.item_id)) },
        })
      : [];
    const existingIds = new Set(existing.map((i) => i.id));
    const validMaterials = materials.filter((m) => existingIds.has(m.item_id));
    const missing = materials
      .filter((m) => !existingIds.has(m.item_id))
      .map((m) => m.item_id);
    if (missing.length) {
      this.logger.warn(
        `Se omitieron materiales de EXP cuyo ítem no existe en items (${missing.join(', ')}); corré primero el sync de items`,
      );
    }

    await this.levelRepo.manager.transaction(async (manager) => {
      if (levels.length) {
        await manager.upsert(ExpLevel, levels, ['type_id', 'level']);
      }
      if (validMaterials.length) {
        await manager.upsert(ExpMaterial, validMaterials, ['item_id']);
      }
    });

    this.logger.log(
      `Progresión sincronizada: ${levels.length} niveles, ${validMaterials.length} materiales`,
    );
    return {
      message: 'Progresión sincronizada',
      levels: levels.length,
      materials: validMaterials.length,
    };
  }

  async getExp(typeId: number) {
    const [levelRows, materialRows] = await Promise.all([
      this.levelRepo.find({
        where: { type_id: typeId },
        order: { level: 'ASC' },
      }),
      this.materialRepo.find({
        where: { type_id: typeId },
        relations: { item: true },
        order: { exp: 'ASC' },
      }),
    ]);

    if (levelRows.length === 0) {
      throw new NotFoundException(
        `No hay datos de progresión para el tipo ${typeId}; sincronizá con POST /progression/sync`,
      );
    }

    return {
      levels: levelRows.map((l) => ({ level: l.level, exp: l.exp })),
      materials: materialRows.map((m) => ({
        item_id: m.item_id,
        exp: m.exp,
        name: m.item.name,
        rarity: m.item.rarity,
        icon: toStarRailResUrl(m.item.icon),
      })),
    };
  }
}
