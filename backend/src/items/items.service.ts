import {
  BadRequestException,
  Injectable,
  Logger,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { ILike, In, Repository } from 'typeorm';
import { Item } from '../entities/items.entity.js';
import { PromotionMaterial } from '../entities/promotion-material.entity.js';
import { DomainItem } from '../domains/entities/domain-item.entity.js';
import { EnemyItem } from '../domains/entities/enemy-item.entity.js';
import { DomainStage } from '../domains/entities/domain-stage.entity.js';
import { DomainLocation } from '../domains/entities/domain-location.entity.js';
import { DomainEnemy } from '../domains/entities/domain-enemy.entity.js';
import type { Enemy } from '../domains/entities/enemy.entity.js';
import { SIMULATED_UNIVERSE_TYPE } from '../domains/utils/simulated-universe.js';
import { groupLocationsByDomain } from '../domains/utils/domain-locations.js';
import { toStageView } from '../domains/utils/domain-stages.js';
import { BaseService } from '../common/base.service.js';
import { toStarRailResUrl } from '../common/star-rail-res.js';
import { containsPattern } from '../common/like.js';
import { PROGRESSION_SUBTYPES } from './progression-subtypes.js';
import {
  SIMULATED_UNIVERSE_SQL_PATTERN,
  mentionsSimulatedUniverse,
} from './simulated-universe-tag.js';

/** Forma pública de un enemigo en las respuestas de /items/:id. */
function toEnemyView(enemy: Enemy) {
  return {
    id: enemy.id,
    name: enemy.name,
    icon: enemy.icon,
    rank: enemy.rank,
    weaknesses: enemy.weaknesses ?? [],
    resistances: enemy.resistances,
    description: enemy.description,
  };
}

@Injectable()
export class ItemsService extends BaseService<Item> {
  private readonly logger = new Logger(ItemsService.name);
  private readonly STAR_RAIL_RES_URL_ITEMS =
    'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/items.json';

  constructor(
    @InjectRepository(Item)
    private readonly itemsRepository: Repository<Item>,
    @InjectRepository(PromotionMaterial)
    private readonly promotionMaterialRepository: Repository<PromotionMaterial>,
    @InjectRepository(DomainItem)
    private readonly domainItemRepository: Repository<DomainItem>,
    @InjectRepository(EnemyItem)
    private readonly enemyItemRepository: Repository<EnemyItem>,
    @InjectRepository(DomainStage)
    private readonly domainStageRepository: Repository<DomainStage>,
    @InjectRepository(DomainLocation)
    private readonly domainLocationRepository: Repository<DomainLocation>,
    @InjectRepository(DomainEnemy)
    private readonly domainEnemyRepository: Repository<DomainEnemy>,
  ) {
    super(itemsRepository);
  }

  async syncItemsFromApi() {
    try {
      const response = await fetch(this.STAR_RAIL_RES_URL_ITEMS);

      const data = await response.json();

      const parsedItems = [];

      for (const key in data) {
        const item = data[key];

        parsedItems.push({
          id: parseInt(item.id) || 0,
          name: item.name,
          type: item.type,
          subType: item.sub_type ?? null,
          rarity: Number(item.rarity) || 0,
          icon: toStarRailResUrl(item.icon) ?? '',
          comeFrom: item.come_from || [],
        });
      }

      await this.itemsRepository.upsert(parsedItems, ['id']);
      this.logger.log(
        'Items sincronizados con éxito:' + parsedItems.length,
      );

      return{
        message: 'Items sincronizados con éxito',
        count: parsedItems.length,
      }
    } catch (error) {
      this.logger.error('Error al sincronizar items desde la API', error);
      throw new HttpException(
        'Error al sincronizar items desde la API',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }


  async getAllItems(page: number, limit: number, name?: string, type?: string){

    const where: any = {};

    if(name) where.name = ILike(containsPattern(name));

    if(type) where.type = type;


    return this.paginate(page, limit, where);
  }

  /** Catálogo de materiales de progresión, paginado y con filtros opcionales. */
  async getMaterials(
    page: number,
    limit: number,
    subType?: string,
    rarity?: number,
    name?: string,
  ) {
    let subTypes: string[] = [...PROGRESSION_SUBTYPES];
    if (subType) {
      const requested = subType
        .split(',')
        .map((value) => value.trim())
        .filter((value) => value !== '');
      const invalid = requested.filter(
        (value) => !(PROGRESSION_SUBTYPES as readonly string[]).includes(value),
      );
      if (invalid.length > 0) {
        throw new BadRequestException(
          `Subtipo no válido: ${invalid.join(', ')}. Valores válidos: ${PROGRESSION_SUBTYPES.join(', ')}`,
        );
      }
      if (requested.length > 0) subTypes = requested;
    }

    const term = name?.trim();
    const [rows, total] = await this.itemsRepository.findAndCount({
      where: {
        subType: In(subTypes),
        ...(rarity !== undefined ? { rarity } : {}),
        ...(term ? { name: ILike(containsPattern(term)) } : {}),
      },
      order: { subType: 'ASC', rarity: 'ASC', id: 'ASC' },
      take: limit,
      skip: (page - 1) * limit,
    });

    // Una sola consulta para marcar los ítems del Universo Simulado de esta página.
    // La frase no lleva tildes, así que alcanza con lower() + LIKE (sin extensión unaccent).
    const simulatedIds = new Set<number>();
    if (rows.length > 0) {
      const found: { id: number }[] = await this.itemsRepository.query(
        `SELECT i.id FROM items i
         WHERE i.id = ANY($1)
           AND (
             EXISTS (
               SELECT 1 FROM domain_items di
               JOIN domains d ON d.id = di.domain_id
               WHERE di.item_id = i.id AND d.type = $2
             )
             OR EXISTS (
               SELECT 1 FROM unnest(i."comeFrom") c WHERE lower(c) LIKE $3
             )
           )`,
        [rows.map((item) => item.id), SIMULATED_UNIVERSE_TYPE, SIMULATED_UNIVERSE_SQL_PATTERN],
      );
      for (const row of found) simulatedIds.add(Number(row.id));
    }

    return {
      data: rows.map((item) => ({
        id: item.id,
        name: item.name,
        type: item.type,
        subType: item.subType,
        rarity: item.rarity,
        icon: toStarRailResUrl(item.icon),
        comeFrom: item.comeFrom,
        description: item.description,
        simulatedUniverse: simulatedIds.has(item.id),
      })),
      meta: { total, page, last_page: Math.ceil(total / limit) || 1 },
    };
  }

  async getItemById(id: number) {
    const item = await this.itemsRepository.findOne({ where: { id } });
    if (!item) {
      throw new NotFoundException(
        `No se encontró ningún ítem con el ID ${id}`,
      );
    }

    const [domainRows, enemyRows, characters] = await Promise.all([
      this.domainItemRepository.find({
        where: { item_id: id },
        relations: { domain: true },
        order: { domain_id: 'ASC' },
      }),
      this.enemyItemRepository.find({
        where: { item_id: id },
        relations: { enemy: true },
      }),
      this.findAscensionCharacters(id),
    ]);

    // Una sola consulta para las dificultades, otra para las ubicaciones y otra para los enemigos de todos los dominios.
    const domainIds = domainRows.map((row) => row.domain_id);
    const [stageRows, locationRows, domainEnemyRows] =
      domainIds.length > 0
        ? await Promise.all([
            this.domainStageRepository.find({
              where: { domain_id: In(domainIds) },
              order: { domain_id: 'ASC', difficulty: 'ASC' },
            }),
            this.domainLocationRepository.find({
              where: { domain_id: In(domainIds) },
            }),
            this.domainEnemyRepository.find({
              where: { domain_id: In(domainIds) },
              relations: { enemy: true },
            }),
          ])
        : [[], [], []];
    const locationsByDomain = groupLocationsByDomain(locationRows);

    const simulatedUniverse =
      domainRows.some((row) => row.domain.type === SIMULATED_UNIVERSE_TYPE) ||
      mentionsSimulatedUniverse(item.comeFrom);

    this.logger.log(
      `[getItemById] item=${id} (${item.name}, subType=${item.subType}) -> ${characters.length} personajes de ascensión${
        characters.length > 0
          ? ` [${characters.map((c) => `${c.id}:${c.name}`).join(', ')}]`
          : ''
      }`,
    );

    return {
      id: item.id,
      name: item.name,
      type: item.type,
      subType: item.subType,
      rarity: item.rarity,
      icon: toStarRailResUrl(item.icon),
      comeFrom: item.comeFrom,
      simulatedUniverse,
      description: item.description,
      domains: domainRows.map((row) => ({
        id: row.domain.id,
        name: row.domain.name,
        type: row.domain.type,
        icon: row.domain.icon,
        location: row.domain.location,
        locations: locationsByDomain.get(row.domain_id) ?? [],
        minWorldLevel: row.min_world_level,
        maxWorldLevel: row.max_world_level,
        stages: stageRows
          .filter((stage) => stage.domain_id === row.domain_id)
          .map(toStageView),
        enemies: domainEnemyRows
          .filter((enemyRow) => enemyRow.domain_id === row.domain_id)
          .map((enemyRow) => toEnemyView(enemyRow.enemy))
          .sort((a, b) => a.name.localeCompare(b.name, 'es')),
      })),
      enemies: enemyRows
        .map((row) => toEnemyView(row.enemy))
        .sort((a, b) => a.name.localeCompare(b.name, 'es')),
      characters,
    };
  }

  /** Personajes que usan este ítem en alguna de sus ascensiones, sin repetir. */
  private async findAscensionCharacters(itemId: number) {
    const rows = await this.promotionMaterialRepository
      .createQueryBuilder('pm')
      .innerJoin('pm.promotion', 'cp')
      .innerJoin('cp.character', 'c')
      .select('c.id', 'id')
      .addSelect('c.name', 'name')
      .addSelect('c.rarity', 'rarity')
      .addSelect('c.path', 'path')
      .addSelect('c.element', 'element')
      .addSelect('c.icon', 'icon')
      .addSelect('c.alt_icon', 'alt_icon')
      .where('pm.item_id = :itemId', { itemId })
      .distinct(true)
      .orderBy('c.rarity', 'DESC')
      .addOrderBy('c.name', 'ASC')
      .addOrderBy('c.id', 'ASC')
      .getRawMany<{
        id: number;
        name: string;
        rarity: number;
        path: string;
        element: string;
        icon: string;
        alt_icon: string | null;
      }>();

    return rows.map((row) => ({
      id: Number(row.id),
      name: row.name,
      rarity: Number(row.rarity),
      path: row.path,
      element: row.element,
      icon: toStarRailResUrl(row.icon),
      alt_icon: toStarRailResUrl(row.alt_icon),
    }));
  }
}
