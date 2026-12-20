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
  TEXT_MAP_EN_PATH,
  TEXT_MAP_ES_PATH,
  textMapKey,
} from '../dimbreath/text-map.js';
import { Item } from '../entities/items.entity.js';
import { EnemyImagesService } from '../enemyImages/enemy-images.service.js';
import { buildEnemySpriteIndex } from '../enemyImages/enemy-sprites.js';
import { FandomWikiService } from '../fandomWiki/fandom-wiki.service.js';
import type { DimbreathMonsterDropRow } from '../interfaces/api_interfaces/dimbreath.interfaces.js';
import { PROGRESSION_SUBTYPES } from '../items/progression-subtypes.js';
import { DomainEnemy } from './entities/domain-enemy.entity.js';
import { DomainItem } from './entities/domain-item.entity.js';
import { DomainLocation } from './entities/domain-location.entity.js';
import { DomainStage } from './entities/domain-stage.entity.js';
import { Domain } from './entities/domain.entity.js';
import { EnemyItem } from './entities/enemy-item.entity.js';
import { Enemy } from './entities/enemy.entity.js';
import {
  buildEnemyRanks,
  buildMonsterIndex,
  collapseWorldLevels,
  collectEnemyDrops,
  domainTypeFor,
  selectFarmDomains,
} from './utils/domain-parsers.js';
import {
  buildDomainStages,
  buildStageLevelIndex,
  indexFarmConfigs,
  toStageView,
} from './utils/domain-stages.js';
import { groupLocationsByDomain } from './utils/domain-locations.js';
import {
  buildDescriptionMap,
  descriptionHashesById,
} from './utils/item-descriptions.js';
import {
  SIMULATED_UNIVERSE_TYPE,
  linkSimulatedUniverseItems,
  parseRogueAreas,
  parseWorldImages,
  simulatedWorldName,
} from './utils/simulated-universe.js';
import {
  buildDomainLocationIndex,
  buildEnemyImageIndex,
  buildTranslationMap,
  cleanGameText,
  collectPlaceNameHashes,
  domainShortName,
  normalizeName,
  scaledImageUrl,
  translatePlace,
  wikiFileKey,
  type NamePair,
  type WikiLocation,
} from './utils/wiki-parsers.js';

const MAPPING_INFO_FILE = 'MappingInfo.json';
const MONSTER_CONFIG_FILE = 'MonsterConfig.json';
const MONSTER_DROP_FILE = 'MonsterDrop.json';
const ITEM_CONFIG_FILE = 'ItemConfig.json';
const MONSTER_TEMPLATE_FILE = 'MonsterTemplateConfig.json';
const COCOON_CONFIG_FILE = 'CocoonConfig.json';
const FARM_ELEMENT_FILE = 'FarmElementConfig.json';
const STAGE_CONFIG_FILE = 'StageConfig.json';
const WORLD_DATA_FILE = 'WorldDataConfig.json';
const MAZE_PLANE_FILE = 'MazePlane.json';
const ROGUE_AREA_FILE = 'RogueAreaConfig.json';
const INSERT_CHUNK_SIZE = 1000;

/** Datos de la wiki de Fandom que completan los dominios y los enemigos. */
interface WikiEnrichment {
  /** domainId -> ubicaciones (ya traducidas al español cuando se pudo). */
  locations: Map<number, WikiLocation[]>;
  /** enemyId -> URL de la imagen. */
  icons: Map<number, string>;
}

interface WikiEnrichmentInput {
  /** Hashes de nombre de cada dominio guardado (el primero que resuelva en inglés gana). */
  domainNameHashes: Map<number, string[]>;
  /** Hash de nombre de cada enemigo guardado. */
  enemyNameHashes: Map<number, string>;
  /** Hashes de WorldName y PlaneName. */
  placeHashes: string[];
  /** Textos en español ya extraídos del TextMapES (incluyen los lugares). */
  spanishTexts: Map<string, string>;
}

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

/** Interpreta un JSON de Dimbreath sin tocar los hashes (cuando no se necesitan); null si no se puede. */
function parsePlainOrNull(raw: string | null): unknown[] | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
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
    @InjectRepository(DomainLocation)
    private readonly domainLocationRepo: Repository<DomainLocation>,
    @InjectRepository(DomainStage)
    private readonly domainStageRepo: Repository<DomainStage>,
    @InjectRepository(Enemy)
    private readonly enemyRepo: Repository<Enemy>,
    @InjectRepository(EnemyItem)
    private readonly enemyItemRepo: Repository<EnemyItem>,
    @InjectRepository(DomainEnemy)
    private readonly domainEnemyRepo: Repository<DomainEnemy>,
    @InjectRepository(Item)
    private readonly itemRepo: Repository<Item>,
    private readonly dimbreath: DimbreathService,
    private readonly fandomWiki: FandomWikiService,
    private readonly enemyImages: EnemyImagesService,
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
      monsterTemplateRaw,
      cocoonConfigRaw,
      farmElementRaw,
      stageConfigRaw,
      worldDataRaw,
      mazePlaneRaw,
      rogueAreaRaw,
      textMapHolder,
    ] = await Promise.all([
      this.dimbreath.fetchText(`ExcelOutput/${MAPPING_INFO_FILE}`),
      this.dimbreath.fetchText(`ExcelOutput/${MONSTER_CONFIG_FILE}`),
      this.dimbreath.fetchExcel<DimbreathMonsterDropRow[]>(MONSTER_DROP_FILE),
      this.dimbreath.fetchText(`ExcelOutput/${ITEM_CONFIG_FILE}`),
      this.dimbreath.fetchText(`ExcelOutput/${MONSTER_TEMPLATE_FILE}`),
      this.dimbreath.fetchText(`ExcelOutput/${COCOON_CONFIG_FILE}`),
      this.dimbreath.fetchText(`ExcelOutput/${FARM_ELEMENT_FILE}`),
      this.dimbreath.fetchText(`ExcelOutput/${STAGE_CONFIG_FILE}`),
      this.dimbreath.fetchText(`ExcelOutput/${WORLD_DATA_FILE}`),
      this.dimbreath.fetchText(`ExcelOutput/${MAZE_PLANE_FILE}`),
      this.dimbreath.fetchText(`ExcelOutput/${ROGUE_AREA_FILE}`),
      this.dimbreath
        .fetchText(TEXT_MAP_ES_PATH)
        .then((raw): { raw: string | null } => ({ raw })),
    ]);

    const mappingRows = parseOrNull(mappingRaw);
    const monsterConfigRows = parseOrNull(monsterConfigRaw);
    const dropRows = Array.isArray(monsterDropRows) ? monsterDropRows : null;
    const monsterTemplateRows = parsePlainOrNull(monsterTemplateRaw);
    const cocoonConfigRows = parsePlainOrNull(cocoonConfigRaw);
    const farmElementRows = parsePlainOrNull(farmElementRaw);
    const stageConfigRows = parsePlainOrNull(stageConfigRaw);
    const rogueAreaRows = parseOrNull(rogueAreaRaw);
    // ItemConfig es opcional: sin él solo se conservan las descripciones guardadas.
    const itemConfigRows = parseOrNull(itemConfigRaw);
    if (!itemConfigRows) {
      this.logger.warn(
        `No se pudo descargar ${ITEM_CONFIG_FILE} de Dimbreath: se conservan las descripciones guardadas`,
      );
    }

    // Mundos y zonas son opcionales: sin ellos los lugares de la wiki quedan en inglés.
    const worldRows = parseOrNull(worldDataRaw);
    const planeRows = parseOrNull(mazePlaneRaw);
    if (!worldRows || !planeRows) {
      this.logger.warn(
        `No se pudo descargar ${[!worldRows ? WORLD_DATA_FILE : null, !planeRows ? MAZE_PLANE_FILE : null].filter(Boolean).join(' ni ')} de Dimbreath: los lugares sin traducción quedan en inglés`,
      );
    }
    const placeHashes = collectPlaceNameHashes(worldRows, planeRows);

    const failed = [
      !mappingRows ? MAPPING_INFO_FILE : null,
      !monsterConfigRows ? MONSTER_CONFIG_FILE : null,
      !dropRows ? MONSTER_DROP_FILE : null,
      !monsterTemplateRows ? MONSTER_TEMPLATE_FILE : null,
      !cocoonConfigRows ? COCOON_CONFIG_FILE : null,
      !farmElementRows ? FARM_ELEMENT_FILE : null,
      !stageConfigRows ? STAGE_CONFIG_FILE : null,
      !rogueAreaRows ? ROGUE_AREA_FILE : null,
      !textMapHolder.raw ? TEXT_MAP_ES_PATH : null,
    ].filter((name): name is string => name !== null);
    if (
      failed.length > 0 ||
      !mappingRows ||
      !monsterConfigRows ||
      !dropRows ||
      !monsterTemplateRows ||
      !cocoonConfigRows ||
      !farmElementRows ||
      !stageConfigRows ||
      !rogueAreaRows
    ) {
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
      select: { id: true, subType: true, comeFrom: true },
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
    const {
      templateByMonsterId,
      nameHashByTemplate,
      introHashByTemplate,
      weaknessesByTemplate,
      resistancesByTemplate,
    } = buildMonsterIndex(monsterConfigRows);
    const enemyRanks = buildEnemyRanks(monsterTemplateRows);
    const configIndex = indexFarmConfigs(cocoonConfigRows, farmElementRows);
    const stageLevels = buildStageLevelIndex(stageConfigRows);
    const enemyDrops = collectEnemyDrops(dropRows);

    const unknownItems = new Set<number>();
    const unknownMonsters = new Set<number>();
    const domainEnemyPairs = new Map<
      string,
      { domainId: number; templateId: number }
    >();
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

    // Mundos del Universo Simulado: también son dominios y sus jefes y destacados se guardan como enemigos.
    const farmDomainIds = new Set(farmDomains.map((domain) => domain.id));
    const worlds = parseRogueAreas(rogueAreaRows).filter((world) => {
      if (!farmDomainIds.has(world.areaId)) return true;
      this.logger.warn(
        `Se descartó el mundo ${world.world} del Universo Simulado: su id ${world.areaId} choca con el de un dominio`,
      );
      return false;
    });
    const unknownWorldMonsters = new Set<number>();
    const worldEnemyIds = new Map<number, number[]>();
    for (const world of worlds) {
      const resolved: number[] = [];
      for (const monsterId of [...world.bossIds, ...world.featuredIds]) {
        const templateId = templateByMonsterId.get(monsterId);
        if (templateId === undefined) {
          unknownWorldMonsters.add(monsterId);
          continue;
        }
        if (!resolved.includes(templateId)) resolved.push(templateId);
        domainEnemyPairs.set(`${world.areaId}:${templateId}`, {
          domainId: world.areaId,
          templateId,
        });
      }
      worldEnemyIds.set(world.areaId, resolved);
    }
    if (unknownWorldMonsters.size > 0) {
      this.logger.warn(
        `Se omitieron ${unknownWorldMonsters.size} enemigos del Universo Simulado que no existen en MonsterConfig (ej. ${[...unknownWorldMonsters].slice(0, 5).join(', ')})`,
      );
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
      const introHash = introHashByTemplate.get(templateId);
      if (introHash) wantedKeys.add(textMapKey(introHash));
    }
    for (const hash of descriptionHashes.values()) {
      wantedKeys.add(textMapKey(hash));
    }
    for (const hash of placeHashes) {
      wantedKeys.add(textMapKey(hash));
    }
    for (const world of worlds) {
      if (world.nameHash) wantedKeys.add(textMapKey(world.nameHash));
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
    const domainStages: DomainStage[] = [];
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
        icon: null,
      } as Domain);

      for (const stage of buildDomainStages(domain, configIndex, stageLevels)) {
        domainStages.push({
          domain_id: domain.id,
          difficulty: stage.difficulty,
          world_level: stage.worldLevel,
          enemy_level: stage.enemyLevel,
          stamina_cost: stage.staminaCost,
        } as DomainStage);
      }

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

    // Mundos del Universo Simulado: dominios sin dificultades ni ubicaciones.
    const worldDomains = new Map<number, Domain>();
    for (const { world, areaId, nameHash } of worlds) {
      const gameName = nameHash
        ? (textMap.get(textMapKey(nameHash)) ?? null)
        : null;
      const domain = {
        id: areaId,
        name: simulatedWorldName(world, gameName),
        type: SIMULATED_UNIVERSE_TYPE,
        description: null,
        location: null,
        icon: null,
      } as Domain;
      domains.push(domain);
      worldDomains.set(areaId, domain);
    }
    const linked = linkSimulatedUniverseItems({
      worlds: worlds.map(({ world, areaId }) => ({
        world,
        domainId: areaId,
        enemyIds: worldEnemyIds.get(areaId) ?? [],
      })),
      items: storedItems.map((item) => ({
        id: item.id,
        comeFrom: item.comeFrom ?? null,
      })),
      enemyDrops,
    });
    let worldItemCount = 0;
    for (const { domainId, itemId } of linked.links) {
      if (!worldDomains.has(domainId) || !existingIds.has(itemId)) continue;
      worldItemCount++;
      domainItems.push({
        domain_id: domainId,
        item_id: itemId,
        min_world_level: 0,
        max_world_level: null,
      } as DomainItem);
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
      const introHash = introHashByTemplate.get(templateId);
      enemies.push({
        id: templateId,
        name,
        // El icono lo resuelve EnemyImagesService más abajo (Cloudinary, wiki o el guardado).
        icon: null,
        rank: enemyRanks.get(templateId) ?? null,
        weaknesses: weaknessesByTemplate.get(templateId) ?? null,
        resistances: resistancesByTemplate.get(templateId) ?? null,
        description: introHash
          ? (textMap.get(textMapKey(introHash)) ?? null)
          : null,
      } as Enemy);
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
          enemyItems.push({
            enemy_id: templateId,
            item_id: itemId,
          } as EnemyItem);
        }
      }
    }

    // 6b. Complemento opcional de la wiki de Fandom (ubicaciones e imágenes). Nunca hace fallar el sync.
    const domainNameHashes = new Map<number, string[]>();
    for (const domain of farmDomains) {
      if (keptDomainIds.has(domain.id))
        domainNameHashes.set(domain.id, domain.nameHashes);
    }
    const enemyNameHashes = new Map<number, string>();
    for (const templateId of keptEnemyIds) {
      const hash = nameHashByTemplate.get(templateId);
      if (hash) enemyNameHashes.set(templateId, hash);
    }
    const wiki = await this.enrichFromWiki({
      domainNameHashes,
      enemyNameHashes,
      placeHashes,
      spanishTexts: textMap,
    });

    // Iconos de enemigos: sprite en Cloudinary; respaldo = wiki (o el guardado si la wiki falló).
    const storedIcons = new Map(
      (await this.enemyRepo.find({ select: { id: true, icon: true } })).map(
        (enemy) => [enemy.id, enemy.icon] as const,
      ),
    );
    const fallbackIcons = new Map<number, string | null>();
    for (const enemy of enemies) {
      fallbackIcons.set(
        enemy.id,
        wiki
          ? (wiki.icons.get(enemy.id) ?? null)
          : (storedIcons.get(enemy.id) ?? null),
      );
    }
    const { icons: enemyIcons, stats: enemyIconStats } =
      await this.enemyImages.resolveIcons({
        enemyIds: enemies.map((enemy) => enemy.id),
        sprites: buildEnemySpriteIndex(monsterTemplateRows),
        fallbackIcons,
        storedIcons,
      });
    for (const enemy of enemies) enemy.icon = enemyIcons.get(enemy.id) ?? null;

    // Imágenes de los mundos del Universo Simulado (independiente de enrichFromWiki).
    const worldNumberByAreaId = new Map(
      worlds.map(({ world, areaId }) => [areaId, world] as const),
    );
    const worldWikiUrls = await this.fetchWorldImageUrls();
    const storedWorldIcons = new Map<number, string | null>();
    for (const stored of await this.domainRepo.find({
      where: { type: SIMULATED_UNIVERSE_TYPE },
      select: { id: true, icon: true },
    })) {
      const world = worldNumberByAreaId.get(stored.id);
      if (world !== undefined) storedWorldIcons.set(world, stored.icon);
    }
    const { icons: worldIcons, stats: worldIconStats } =
      await this.enemyImages.resolveWorldImages({
        worlds: [...worldNumberByAreaId.values()],
        wikiUrls: worldWikiUrls ?? new Map(),
        storedIcons: storedWorldIcons,
      });
    for (const { world, areaId } of worlds) {
      const domain = worldDomains.get(areaId);
      if (domain) domain.icon = worldIcons.get(world) ?? null;
    }

    const domainLocations: DomainLocation[] = [];
    if (wiki) {
      for (const [domainId, locations] of wiki.locations) {
        if (!keptDomainIds.has(domainId)) continue;
        for (const { world, area } of locations) {
          domainLocations.push({
            domain_id: domainId,
            world,
            area,
          } as DomainLocation);
        }
      }
    }

    // 7. Guardado atómico e idempotente.
    try {
      await this.domainRepo.manager.transaction(async (manager) => {
        await manager.createQueryBuilder().delete().from(DomainItem).execute();
        await manager.createQueryBuilder().delete().from(DomainStage).execute();
        // Sin datos de la wiki no se toca domain_locations: se conservan las ubicaciones guardadas.
        if (wiki) {
          await manager
            .createQueryBuilder()
            .delete()
            .from(DomainLocation)
            .execute();
        }
        await manager.createQueryBuilder().delete().from(DomainEnemy).execute();
        await manager.createQueryBuilder().delete().from(EnemyItem).execute();

        for (const part of chunk(domains)) {
          await manager.upsert(Domain, part, ['id']);
        }
        for (const part of chunk(enemies)) {
          await manager.upsert(Enemy, part, ['id']);
        }
        for (const part of chunk(domainLocations)) {
          await manager.insert(DomainLocation, part);
        }
        for (const part of chunk(domainStages)) {
          await manager.insert(DomainStage, part);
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
          await manager.delete(Domain, {
            id: Not(In(domains.map((d) => d.id))),
          });
        } else {
          await manager.createQueryBuilder().delete().from(Domain).execute();
        }
        if (enemies.length > 0) {
          await manager.delete(Enemy, {
            id: Not(In(enemies.map((e) => e.id))),
          });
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
      domainStages: domainStages.length,
      enemies: enemies.length,
      enemyItems: enemyItems.length,
      domainEnemies: domainEnemies.length,
      descriptions: descriptions.size,
      domainLocations: wiki ? domainLocations.length : null,
      enemyIcons: enemyIconStats,
      simulatedUniverse: {
        worlds: worldDomains.size,
        enemies: domainEnemies.filter(({ domain_id }) =>
          worldDomains.has(domain_id),
        ).length,
        items: worldItemCount,
        itemsPorMundo: linked.byWorldText,
        itemsPorEnemigos: linked.byEnemies,
        icons: worldIconStats,
      },
      wiki: wiki ? ('ok' as const) : ('sin datos' as const),
    };
    this.logger.log(
      `Fuentes de obtención sincronizadas: ${result.domains} dominios, ${result.domainItems} ítems de dominio, ${result.domainStages} dificultades de dominio, ${result.enemies} enemigos, ${result.enemyItems} ítems de enemigo, ${result.domainEnemies} enemigos de dominio, ${result.descriptions} descripciones de ítems, ${result.domainLocations ?? 'sin cambios en las'} ubicaciones de dominio, imágenes de enemigos (Cloudinary ${result.enemyIcons.cloudinary}, manuales ${result.enemyIcons.manual}, wiki ${result.enemyIcons.wiki}, sin imagen ${result.enemyIcons.sinImagen}, subidas ${result.enemyIcons.subidas}, estado ${result.enemyIcons.estado}), Universo Simulado (${result.simulatedUniverse.worlds} mundos, ${result.simulatedUniverse.enemies} enemigos, ${result.simulatedUniverse.items} ítems: ${result.simulatedUniverse.itemsPorMundo} por mundo y ${result.simulatedUniverse.itemsPorEnemigos} por enemigos; imágenes Cloudinary ${worldIconStats.cloudinary}, wiki ${worldIconStats.wiki}, sin imagen ${worldIconStats.sinImagen}, subidas ${worldIconStats.subidas}, estado ${worldIconStats.estado}), wiki: ${result.wiki}`,
    );
    return result;
  }

  /**
   * URL original de la imagen de cada mundo del Universo Simulado según la wiki de Fandom
   * (categoría "Simulated Universe World"). Nunca lanza: ante cualquier fallo devuelve null.
   */
  private async fetchWorldImageUrls(): Promise<Map<number, string> | null> {
    const fail = (motivo: string): null => {
      this.logger.warn(
        `No se pudieron leer las imágenes de los mundos del Universo Simulado en la wiki: ${motivo}`,
      );
      return null;
    };
    try {
      const titles = await this.fandomWiki.categoryMembers(
        'Simulated Universe World',
      );
      if (!titles) return fail('falló la lista de mundos');
      const pages = await this.fandomWiki.pageContents(titles);
      if (!pages) return fail('fallaron las páginas de los mundos');
      const fileByWorld = parseWorldImages(pages);
      const urls = await this.fandomWiki.imageUrls([
        ...new Set(fileByWorld.values()),
      ]);
      if (!urls) return fail('fallaron las URLs de las imágenes');
      const byWorld = new Map<number, string>();
      for (const [world, file] of fileByWorld) {
        const url = urls.get(file);
        if (url) byWorld.set(world, url);
      }
      return byWorld;
    } catch (error) {
      return fail(error instanceof Error ? error.message : String(error));
    }
  }

  /**
   * Completa con la wiki de Fandom las ubicaciones de los dominios y la imagen de los enemigos.
   * El emparejamiento es por nombre en inglés (TextMapEN de Dimbreath): sin emparejamiento difuso.
   * Ojo: Dimbreath tiene varios IDs de cáliz con el mismo nombre (p. ej. 1001, 1011, 1014, 1025 y
   * 1028 = "Bud of Memories") y no hay forma fiable de saber qué ID es qué ubicación, así que cada
   * ID recibe TODAS las ubicaciones de su nombre.
   * Nunca lanza: si falla el TextMapEN o la wiki devuelve null y el sync conserva lo guardado.
   */
  private async enrichFromWiki(
    input: WikiEnrichmentInput,
  ): Promise<WikiEnrichment | null> {
    const fail = (motivo: string): null => {
      this.logger.warn(
        `No se pudo completar con la wiki de Fandom: ${motivo}; se conservan las ubicaciones e iconos guardados`,
      );
      return null;
    };

    try {
      // Hashes del TextMapEN que hacen falta (el archivo pesa ~65 MB: se suelta apenas se extrae).
      const wanted = new Set<string>();
      for (const hashes of input.domainNameHashes.values()) {
        for (const hash of hashes) wanted.add(textMapKey(hash));
      }
      for (const hash of input.enemyNameHashes.values())
        wanted.add(textMapKey(hash));
      for (const hash of input.placeHashes) wanted.add(textMapKey(hash));

      let englishRaw: string | null =
        await this.dimbreath.fetchText(TEXT_MAP_EN_PATH);
      if (!englishRaw) return fail(`no se pudo descargar ${TEXT_MAP_EN_PATH}`);
      const english = extractTextMapEntries(englishRaw, wanted);
      englishRaw = null;

      // Traducción EN -> ES de mundos y zonas.
      const pairs: NamePair[] = [];
      for (const hash of input.placeHashes) {
        const key = textMapKey(hash);
        const en = english.get(key);
        const es = input.spanishTexts.get(key);
        if (en && es)
          pairs.push({ en: cleanGameText(en), es: cleanGameText(es) });
      }
      const translations = buildTranslationMap(pairs);

      // Nombre en inglés normalizado de cada dominio y enemigo.
      const domainKeys = new Map<number, string>();
      for (const [domainId, hashes] of input.domainNameHashes) {
        for (const hash of hashes) {
          const en = english.get(textMapKey(hash));
          if (en) {
            domainKeys.set(
              domainId,
              normalizeName(domainShortName(cleanGameText(en))),
            );
            break;
          }
        }
      }
      const enemyKeys = new Map<number, string>();
      for (const [enemyId, hash] of input.enemyNameHashes) {
        const en = english.get(textMapKey(hash));
        if (en) enemyKeys.set(enemyId, normalizeName(cleanGameText(en)));
      }

      // Wiki: dominios (ubicaciones) y enemigos (imagen).
      const domainTitles = await this.fandomWiki.categoryMembers('Domains');
      if (!domainTitles) return fail('falló la lista de dominios');
      const domainPages = await this.fandomWiki.pageContents(domainTitles);
      if (!domainPages) return fail('fallaron las páginas de dominios');
      const locationIndex = buildDomainLocationIndex(domainPages);

      const enemyTitles = await this.fandomWiki.categoryMembers('Enemies');
      if (!enemyTitles) return fail('falló la lista de enemigos');
      const enemyPages = await this.fandomWiki.pageContents(enemyTitles);
      if (!enemyPages) return fail('fallaron las páginas de enemigos');
      const imageIndex = buildEnemyImageIndex(enemyPages);

      const fileByEnemy = new Map<number, string>();
      for (const [enemyId, key] of enemyKeys) {
        const file = imageIndex.get(key);
        if (file) fileByEnemy.set(enemyId, wikiFileKey(file));
      }
      const imageUrls = await this.fandomWiki.imageUrls([
        ...new Set(fileByEnemy.values()),
      ]);
      if (!imageUrls) return fail('fallaron las URLs de las imágenes');

      const locations = new Map<number, WikiLocation[]>();
      const unmatchedDomains: string[] = [];
      for (const domainId of input.domainNameHashes.keys()) {
        const key = domainKeys.get(domainId);
        const found = key ? locationIndex.get(key) : undefined;
        if (!found || found.length === 0) {
          unmatchedDomains.push(
            `${domainId} (${key ?? 'sin nombre en inglés'})`,
          );
          continue;
        }
        const unique = new Map<string, WikiLocation>();
        for (const location of found) {
          const world = translatePlace(location.world, translations);
          const area = translatePlace(location.area, translations);
          unique.set(`${world}\u0000${area}`, { world, area });
        }
        locations.set(domainId, [...unique.values()]);
      }

      const icons = new Map<number, string>();
      const unmatchedEnemies: string[] = [];
      for (const enemyId of input.enemyNameHashes.keys()) {
        const file = fileByEnemy.get(enemyId);
        const url = file ? imageUrls.get(file) : undefined;
        if (url) icons.set(enemyId, scaledImageUrl(url));
        else
          unmatchedEnemies.push(
            `${enemyId} (${enemyKeys.get(enemyId) ?? 'sin nombre en inglés'})`,
          );
      }

      if (unmatchedDomains.length > 0) {
        this.logger.warn(
          `${unmatchedDomains.length} dominios sin ubicación en la wiki (ej. ${unmatchedDomains.slice(0, 5).join(', ')})`,
        );
      }
      if (unmatchedEnemies.length > 0) {
        this.logger.warn(
          `${unmatchedEnemies.length} enemigos sin imagen en la wiki (ej. ${unmatchedEnemies.slice(0, 5).join(', ')})`,
        );
      }
      return { locations, icons };
    } catch (error) {
      return fail(error instanceof Error ? error.message : String(error));
    }
  }

  async getDomains(page: number, limit: number, type?: string) {
    const [data, total] = await this.domainRepo.findAndCount({
      where: type ? { type } : {},
      order: { id: 'ASC' },
      take: limit,
      skip: (page - 1) * limit,
    });
    const locationsByDomain = await this.locationsFor(
      data.map((domain) => domain.id),
    );
    return {
      data: data.map((domain) => ({
        ...domain,
        locations: locationsByDomain.get(domain.id) ?? [],
      })),
      meta: { total, page, last_page: Math.ceil(total / limit) || 1 },
    };
  }

  /** Ubicaciones de varios dominios con una sola consulta, ordenadas por mundo y zona. */
  private async locationsFor(domainIds: number[]) {
    if (domainIds.length === 0)
      return new Map<number, { world: string; area: string }[]>();
    const rows = await this.domainLocationRepo.find({
      where: { domain_id: In(domainIds) },
    });
    return groupLocationsByDomain(rows);
  }

  async getDomainById(id: number) {
    const domain = await this.domainRepo.findOne({ where: { id } });
    if (!domain) {
      throw new NotFoundException(
        `No se encontró ningún dominio con el ID ${id}`,
      );
    }

    const [itemRows, enemyRows, stageRows, locationsByDomain] =
      await Promise.all([
        this.domainItemRepo.find({
          where: { domain_id: id },
          relations: { item: true },
        }),
        this.domainEnemyRepo.find({
          where: { domain_id: id },
          relations: { enemy: true },
        }),
        this.domainStageRepo.find({
          where: { domain_id: id },
          order: { difficulty: 'ASC' },
        }),
        this.locationsFor([id]),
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
        rank: row.enemy.rank,
        weaknesses: row.enemy.weaknesses ?? [],
        resistances: row.enemy.resistances,
        description: row.enemy.description,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));

    return {
      id: domain.id,
      name: domain.name,
      type: domain.type,
      description: domain.description,
      icon: domain.icon,
      location: domain.location,
      locations: locationsByDomain.get(id) ?? [],
      stages: stageRows.map(toStageView),
      items,
      enemies,
    };
  }

  /** Mapa item_id -> dominios donde cae, para agrupar materiales por dominio (US-12). */
  async getItemSources() {
    const [domainItems, locationRows] = await Promise.all([
      this.domainItemRepo.find({
        relations: { domain: true },
        order: { domain_id: 'ASC' },
      }),
      this.domainLocationRepo.find(),
    ]);
    const locationsByDomain = groupLocationsByDomain(locationRows);
    const items: Record<
      number,
      {
        id: number;
        name: string;
        type: string;
        locations: { world: string; area: string }[];
      }[]
    > = {};

    for (const row of domainItems) {
      const list = (items[row.item_id] ??= []);
      list.push({
        id: row.domain.id,
        name: row.domain.name,
        type: row.domain.type,
        locations: locationsByDomain.get(row.domain_id) ?? [],
      });
    }

    return { items };
  }
}
