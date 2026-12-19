import {
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Not, Repository } from 'typeorm';
import { BaseService } from '../common/base.service.js';
import { toStarRailResUrl } from '../common/star-rail-res.js';
import { DimbreathService } from '../dimbreath/dimbreath.service.js';
import {
  extractTextMapEntries,
  parseHashesAsStrings,
  TEXT_MAP_ES_PATH,
  textMapKey,
} from '../dimbreath/text-map.js';
import { Item } from '../entities/items.entity.js';
import type { DimbreathMonsterDropRow } from '../interfaces/api_interfaces/dimbreath.interfaces.js';
import { PROGRESSION_SUBTYPES } from '../items/progression-subtypes.js';
import { DomainEnemy } from './entities/domain-enemy.entity.js';
import { DomainItem } from './entities/domain-item.entity.js';
import { Domain } from './entities/domain.entity.js';
import { EnemyItem } from './entities/enemy-item.entity.js';
import { Enemy } from './entities/enemy.entity.js';
import {
  buildMonsterIndex,
  collapseWorldLevels,
  collectEnemyDrops,
  domainTypeFor,
  selectFarmDomains,
} from './utils/domain-parsers.js';
import {
  buildDescriptionMap,
  descriptionHashesById,
} from './utils/item-descriptions.js';

const MAPPING_INFO_FILE = 'MappingInfo.json';
const MONSTER_CONFIG_FILE = 'MonsterConfig.json';
const MONSTER_DROP_FILE = 'MonsterDrop.json';
const ITEM_CONFIG_FILE = 'ItemConfig.json';
const INSERT_CHUNK_SIZE = 1000;

function chunk<T>(list: T[], size = INSERT_CHUNK_SIZE): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < list.length; i += size) {
    chunks.push(list.slice(i, i + size));
  }
  return chunks;
}

/** Interpreta un JSON de Dimbreath con hashes como string; null si no se puede. */
function parseOrNull(raw: string | null): unknown[] | null {
  if (!raw) return null;
  try {
    const parsed = parseHashesAsStrings(raw);
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

@Injectable()
export class DomainsService extends BaseService<Domain> {
  private readonly logger = new Logger(DomainsService.name);

  constructor(
    @InjectRepository(Domain)
    private readonly domainRepo: Repository<Domain>,
    @InjectRepository(DomainItem)
    private readonly domainItemRepo: Repository<DomainItem>,
    @InjectRepository(Enemy)
    private readonly enemyRepo: Repository<Enemy>,
    @InjectRepository(EnemyItem)
    private readonly enemyItemRepo: Repository<EnemyItem>,
    @InjectRepository(DomainEnemy)
    private readonly domainEnemyRepo: Repository<DomainEnemy>,
    @InjectRepository(Item)
    private readonly itemRepo: Repository<Item>,
    private readonly dimbreath: DimbreathService,
  ) {
    super(domainRepo);
  }

  async syncFromDimbreath() {
    // 1. Descarga en paralelo. El TextMap (~65 MB) va en un contenedor mutable para soltarlo después.
    const [
      mappingRaw,
      monsterConfigRaw,
      monsterDropRows,
      itemConfigRaw,
      textMapHolder,
    ] = await Promise.all([
        this.dimbreath.fetchText(`ExcelOutput/${MAPPING_INFO_FILE}`),
        this.dimbreath.fetchText(`ExcelOutput/${MONSTER_CONFIG_FILE}`),
        this.dimbreath.fetchExcel<DimbreathMonsterDropRow[]>(MONSTER_DROP_FILE),
        this.dimbreath.fetchText(`ExcelOutput/${ITEM_CONFIG_FILE}`),
        this.dimbreath
          .fetchText(TEXT_MAP_ES_PATH)
          .then((raw): { raw: string | null } => ({ raw })),
    ]);

    const mappingRows = parseOrNull(mappingRaw);
    const monsterConfigRows = parseOrNull(monsterConfigRaw);
    const dropRows = Array.isArray(monsterDropRows) ? monsterDropRows : null;
    // ItemConfig es opcional: sin él solo se conservan las descripciones guardadas.
    const itemConfigRows = parseOrNull(itemConfigRaw);
    if (!itemConfigRows) {
      this.logger.warn(
        `No se pudo descargar ${ITEM_CONFIG_FILE} de Dimbreath: se conservan las descripciones guardadas`,
      );
    }

    const failed = [
      !mappingRows ? MAPPING_INFO_FILE : null,
      !monsterConfigRows ? MONSTER_CONFIG_FILE : null,
      !dropRows ? MONSTER_DROP_FILE : null,
      !textMapHolder.raw ? TEXT_MAP_ES_PATH : null,
    ].filter((name): name is string => name !== null);
    if (failed.length > 0 || !mappingRows || !monsterConfigRows || !dropRows) {
      textMapHolder.raw = null;
      const files = failed.join(', ');
      this.logger.warn(
        `No se pudieron descargar o interpretar las fuentes de obtención de Dimbreath: ${files}`,
      );
      throw new HttpException(
        `No se pudieron descargar las fuentes de obtención de Dimbreath (${files}); se conservan los datos guardados`,
        HttpStatus.BAD_GATEWAY,
      );
    }

    // 2. Ítems existentes y de progresión (evita romper las FK).
    const storedItems = await this.itemRepo.find({
      select: { id: true, subType: true },
    });
    if (storedItems.length === 0) {
      textMapHolder.raw = null;
      throw new HttpException(
        'La tabla de ítems está vacía: corré primero el sync de items; se conservan los datos guardados',
        HttpStatus.CONFLICT,
      );
    }
    const existingIds = new Set(storedItems.map((item) => item.id));
    const progressionIds = new Set(
      storedItems
        .filter(
          (item) =>
            item.subType !== null &&
            (PROGRESSION_SUBTYPES as readonly string[]).includes(item.subType),
        )
        .map((item) => item.id),
    );

    // 3-5. Dominios, enemigos y sus relaciones.
    const farmDomains = selectFarmDomains(mappingRows);
    const { templateByMonsterId, nameHashByTemplate } =
      buildMonsterIndex(monsterConfigRows);
    const enemyDrops = collectEnemyDrops(dropRows);

    const unknownItems = new Set<number>();
    const unknownMonsters = new Set<number>();
    const domainEnemyPairs = new Map<string, { domainId: number; templateId: number }>();
    for (const domain of farmDomains) {
      for (const monsterId of domain.monsterIds) {
        const templateId = templateByMonsterId.get(monsterId);
        if (templateId === undefined) {
          unknownMonsters.add(monsterId);
          continue;
        }
        domainEnemyPairs.set(`${domain.id}:${templateId}`, {
          domainId: domain.id,
          templateId,
        });
      }
    }
    if (unknownMonsters.size > 0) {
      this.logger.warn(
        `Se omitieron ${unknownMonsters.size} enemigos de dominios que no existen en MonsterConfig (ej. ${[...unknownMonsters].slice(0, 5).join(', ')})`,
      );
    }

    const enemyTemplates = new Set<number>();
    for (const [templateId, items] of enemyDrops) {
      if ([...items].some((id) => progressionIds.has(id))) {
        enemyTemplates.add(templateId);
      }
    }
    for (const { templateId } of domainEnemyPairs.values()) {
      enemyTemplates.add(templateId);
    }

    const descriptionHashes = itemConfigRows
      ? descriptionHashesById(itemConfigRows, progressionIds)
      : new Map<number, string>();
    if (itemConfigRows && descriptionHashes.size < progressionIds.size) {
      const withoutDesc = [...progressionIds].filter(
        (id) => !descriptionHashes.has(id),
      );
      this.logger.warn(
        `${withoutDesc.length} ítems de progresión sin ItemDesc en ItemConfig (ej. ${withoutDesc.slice(0, 10).join(', ')})`,
      );
    }

    // 6. Textos: una sola pasada por el TextMap con todos los hashes necesarios.
    const wantedKeys = new Set<string>();
    for (const domain of farmDomains) {
      for (const hash of [...domain.nameHashes, ...domain.descHashes]) {
        wantedKeys.add(textMapKey(hash));
      }
    }
    for (const templateId of enemyTemplates) {
      const hash = nameHashByTemplate.get(templateId);
      if (hash) wantedKeys.add(textMapKey(hash));
    }
    for (const hash of descriptionHashes.values()) {
      wantedKeys.add(textMapKey(hash));
    }
    const textMap = extractTextMapEntries(textMapHolder.raw ?? '', wantedKeys);
    // Se suelta el texto crudo (~65 MB) para que el GC lo recoja antes de guardar.
    textMapHolder.raw = null;

    const firstResolved = (hashes: string[]): string | null => {
      for (const hash of hashes) {
        const text = textMap.get(textMapKey(hash));
        if (text) return text;
      }
      return null;
    };

    const descriptions = buildDescriptionMap(descriptionHashes, textMap);

    const domains: Domain[] = [];
    const domainItems: DomainItem[] = [];
    const unnamedDomains: number[] = [];
    for (const domain of farmDomains) {
      const name = firstResolved(domain.nameHashes);
      if (!name) {
        unnamedDomains.push(domain.id);
        continue;
      }
      domains.push({
        id: domain.id,
        name,
        type: domainTypeFor(domain.farmType, name),
        description: firstResolved(domain.descHashes),
        location: null,
      } as Domain);

      for (const [itemId, range] of collapseWorldLevels(domain.levels)) {
        if (!existingIds.has(itemId)) {
          unknownItems.add(itemId);
          continue;
        }
        domainItems.push({
          domain_id: domain.id,
          item_id: itemId,
          min_world_level: range.minWorldLevel,
          max_world_level: range.maxWorldLevel,
        } as DomainItem);
      }
    }
    if (unnamedDomains.length > 0) {
      this.logger.warn(
        `Se omitieron dominios sin nombre en el TextMap: ${unnamedDomains.join(', ')}`,
      );
    }
    if (unknownItems.size > 0) {
      this.logger.warn(
        `Se omitieron ${unknownItems.size} ítems de dominios que no existen en items (ej. ${[...unknownItems].slice(0, 10).join(', ')}); corré primero el sync de items`,
      );
    }

    const enemies: Enemy[] = [];
    const unnamedEnemies: number[] = [];
    const keptEnemyIds = new Set<number>();
    for (const templateId of enemyTemplates) {
      const hash = nameHashByTemplate.get(templateId);
      const name = hash ? textMap.get(textMapKey(hash)) : undefined;
      if (!name) {
        unnamedEnemies.push(templateId);
        continue;
      }
      keptEnemyIds.add(templateId);
      enemies.push({ id: templateId, name, icon: null } as Enemy);
    }
    if (unnamedEnemies.length > 0) {
      this.logger.warn(
        `Se omitieron ${unnamedEnemies.length} enemigos sin nombre en el TextMap (ej. ${unnamedEnemies.slice(0, 10).join(', ')})`,
      );
    }

    const keptDomainIds = new Set(domains.map((d) => d.id));
    const domainEnemies: DomainEnemy[] = [...domainEnemyPairs.values()]
      .filter(
        ({ domainId, templateId }) =>
          keptDomainIds.has(domainId) && keptEnemyIds.has(templateId),
      )
      .map(
        ({ domainId, templateId }) =>
          ({ domain_id: domainId, enemy_id: templateId }) as DomainEnemy,
      );

    const enemyItems: EnemyItem[] = [];
    for (const templateId of keptEnemyIds) {
      for (const itemId of enemyDrops.get(templateId) ?? []) {
        if (existingIds.has(itemId)) {
          enemyItems.push({ enemy_id: templateId, item_id: itemId } as EnemyItem);
        }
      }
    }

    // 7. Guardado atómico e idempotente.
    try {
      await this.domainRepo.manager.transaction(async (manager) => {
        await manager.createQueryBuilder().delete().from(DomainItem).execute();
        await manager.createQueryBuilder().delete().from(DomainEnemy).execute();
        await manager.createQueryBuilder().delete().from(EnemyItem).execute();

        for (const part of chunk(domains)) {
          await manager.upsert(Domain, part, ['id']);
        }
        for (const part of chunk(enemies)) {
          await manager.upsert(Enemy, part, ['id']);
        }
        for (const part of chunk(domainItems)) {
          await manager.insert(DomainItem, part);
        }
        for (const part of chunk(domainEnemies)) {
          await manager.insert(DomainEnemy, part);
        }
        for (const part of chunk(enemyItems)) {
          await manager.insert(EnemyItem, part);
        }

        // Solo se actualizan los ítems con texto resuelto: el resto conserva su descripción.
        for (const [itemId, description] of descriptions) {
          await manager.update(Item, { id: itemId }, { description });
        }

        // Fuera del nuevo conjunto: dominios y enemigos que ya no existen en el juego.
        if (domains.length > 0) {
          await manager.delete(Domain, { id: Not(In(domains.map((d) => d.id))) });
        } else {
          await manager.createQueryBuilder().delete().from(Domain).execute();
        }
        if (enemies.length > 0) {
          await manager.delete(Enemy, { id: Not(In(enemies.map((e) => e.id))) });
        } else {
          await manager.createQueryBuilder().delete().from(Enemy).execute();
        }
      });
    } catch (error) {
      this.logger.error('Error al guardar las fuentes de obtención', error);
      throw new HttpException(
        'Error al guardar las fuentes de obtención',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }

    // 8. Resultado.
    const result = {
      message: 'Fuentes de obtención sincronizadas',
      domains: domains.length,
      domainItems: domainItems.length,
      enemies: enemies.length,
      enemyItems: enemyItems.length,
      domainEnemies: domainEnemies.length,
      descriptions: descriptions.size,
    };
    this.logger.log(
      `Fuentes de obtención sincronizadas: ${result.domains} dominios, ${result.domainItems} ítems de dominio, ${result.enemies} enemigos, ${result.enemyItems} ítems de enemigo, ${result.domainEnemies} enemigos de dominio, ${result.descriptions} descripciones de ítems`,
    );
    return result;
  }

  async getDomains(page: number, limit: number, type?: string) {
    const [data, total] = await this.domainRepo.findAndCount({
      where: type ? { type } : {},
      order: { id: 'ASC' },
      take: limit,
      skip: (page - 1) * limit,
    });
    return {
      data,
      meta: { total, page, last_page: Math.ceil(total / limit) || 1 },
    };
  }

  async getDomainById(id: number) {
    const domain = await this.domainRepo.findOne({ where: { id } });
    if (!domain) {
      throw new NotFoundException(
        `No se encontró ningún dominio con el ID ${id}`,
      );
    }

    const [itemRows, enemyRows] = await Promise.all([
      this.domainItemRepo.find({
        where: { domain_id: id },
        relations: { item: true },
      }),
      this.domainEnemyRepo.find({
        where: { domain_id: id },
        relations: { enemy: true },
      }),
    ]);

    const items = itemRows
      .map((row) => ({
        id: row.item.id,
        name: row.item.name,
        rarity: row.item.rarity,
        icon: toStarRailResUrl(row.item.icon),
        subType: row.item.subType,
        minWorldLevel: row.min_world_level,
        maxWorldLevel: row.max_world_level,
      }))
      .sort((a, b) => b.rarity - a.rarity || a.id - b.id);

    const enemies = enemyRows
      .map((row) => ({
        id: row.enemy.id,
        name: row.enemy.name,
        icon: row.enemy.icon,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));

    return {
      id: domain.id,
      name: domain.name,
      type: domain.type,
      description: domain.description,
      location: domain.location,
      items,
      enemies,
    };
  }
}
