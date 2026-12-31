import {
  Injectable,
  Logger,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { FindOptionsWhere, ILike, Repository } from 'typeorm';
import { Relic } from '../entities/relics.entity.js';
import { resolveGender } from '../common/game-text.js';
import { containsPattern } from '../common/like.js';
import { RelicSet } from './relic-set.entity.js';
import { RelicMainAffix } from './relic-main-affix.entity.js';
import { RelicSubAffix } from './relic-sub-affix.entity.js';
import { parseRelicSets, type ParsedRelicSet } from './utils/relic-sets.js';
import {
  parseRelicMainAffixes,
  type ParsedRelicMainAffix,
} from './utils/relic-main-affixes.js';
import {
  parseRelicSubAffixes,
  type ParsedRelicSubAffix,
} from './utils/relic-sub-affixes.js';
import type { ApiRelicSet } from '../interfaces/api_interfaces/star-rail-api.interfaces.js';
import type { PaginatedResult } from '../interfaces/pagination/pagination.interface.js';
import type { RelicSetQueryDto } from './dto/relic-set-query.dto.js';

@Injectable()
export class RelicService {
  private readonly logger = new Logger(RelicService.name);
  private readonly STAR_RAIL_RES_URL =
    'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/relics.json';
  private readonly RELIC_SETS_URL =
    'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/relic_sets.json';
  private readonly RELIC_MAIN_AFFIXES_URL =
    'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/relic_main_affixes.json';
  private readonly RELIC_SUB_AFFIXES_URL =
    'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/relic_sub_affixes.json';
  private readonly PROPERTIES_URL =
    'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/properties.json';

  constructor(
    @InjectRepository(Relic)
    private readonly relicRepository: Repository<Relic>, // Inyecta el repositorio de TypeORM para la entidad Relic
    @InjectRepository(RelicSet)
    private readonly relicSetRepository: Repository<RelicSet>,
    @InjectRepository(RelicMainAffix)
    private readonly mainAffixRepository: Repository<RelicMainAffix>,
    @InjectRepository(RelicSubAffix)
    private readonly subAffixRepository: Repository<RelicSubAffix>,
  ) {}

  /**
   * Descarga y parsea los sets de reliquias. Es opcional: si algo falla
   * devuelve null y deja un warn, sin cortar el sync de piezas.
   */
  private async fetchRelicSets(): Promise<ParsedRelicSet[] | null> {
    try {
      const response = await fetch(this.RELIC_SETS_URL);
      if (!response.ok) {
        throw new Error(`la API respondió ${response.status}`);
      }
      const raw = (await response.json()) as Record<string, ApiRelicSet>;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        throw new Error('el JSON no tiene el formato esperado');
      }
      const { sets, skipped } = parseRelicSets(raw);
      if (skipped.length > 0) {
        this.logger.warn(
          `Sets de reliquias omitidos por id inválido: ${skipped.join(', ')}`,
        );
      }
      return sets;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `No se pudieron sincronizar los sets de reliquias: ${reason}. Se conservan los guardados`,
      );
      return null;
    }
  }

  /**
   * Descarga y parsea las estadísticas principales de las reliquias. Es
   * opcional: si algo falla (o no queda ninguna fila) devuelve null y deja
   * un warn, sin cortar el sync de piezas ni tocar lo guardado.
   */
  private async fetchMainAffixes(): Promise<ParsedRelicMainAffix[] | null> {
    try {
      const [affixesRes, propertiesRes] = await Promise.all([
        fetch(this.RELIC_MAIN_AFFIXES_URL),
        fetch(this.PROPERTIES_URL),
      ]);
      for (const res of [affixesRes, propertiesRes]) {
        if (!res.ok) {
          throw new Error(`la API respondió ${res.status}`);
        }
      }
      const [rawAffixes, rawProperties] = (await Promise.all([
        affixesRes.json(),
        propertiesRes.json(),
      ])) as [unknown, unknown];
      const { rows, skipped } = parseRelicMainAffixes(
        rawAffixes,
        rawProperties,
      );
      if (skipped.length > 0) {
        this.logger.warn(
          `Estadísticas principales omitidas por datos inválidos: ${skipped.join(', ')}`,
        );
      }
      if (rows.length === 0) {
        throw new Error('el JSON no tiene estadísticas válidas');
      }
      return rows;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `No se pudieron sincronizar las estadísticas principales: ${reason}. Se conservan las guardadas`,
      );
      return null;
    }
  }

  /**
   * Descarga y parsea los substats de las reliquias (US-16). Es opcional: si
   * algo falla (o no queda ninguna fila) devuelve null y deja un warn, sin
   * cortar el sync de piezas ni tocar lo guardado.
   */
  private async fetchSubAffixes(): Promise<ParsedRelicSubAffix[] | null> {
    try {
      const [affixesRes, propertiesRes] = await Promise.all([
        fetch(this.RELIC_SUB_AFFIXES_URL),
        fetch(this.PROPERTIES_URL),
      ]);
      for (const res of [affixesRes, propertiesRes]) {
        if (!res.ok) {
          throw new Error(`la API respondió ${res.status}`);
        }
      }
      const [rawAffixes, rawProperties] = (await Promise.all([
        affixesRes.json(),
        propertiesRes.json(),
      ])) as [unknown, unknown];
      const { rows, skipped } = parseRelicSubAffixes(rawAffixes, rawProperties);
      if (skipped.length > 0) {
        this.logger.warn(
          `Substats omitidos por datos inválidos: ${skipped.join(', ')}`,
        );
      }
      if (rows.length === 0) {
        throw new Error('el JSON no tiene substats válidos');
      }
      return rows;
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `No se pudieron sincronizar los substats de reliquias: ${reason}. Se conservan los guardados`,
      );
      return null;
    }
  }

  async syncRelicsFromApi() {
    this.logger.log(
      'Conectando a la API de Star Rail para sincronizar reliquias...',
    );

    try {
      const [response, relicSets, mainAffixes, subAffixes] = await Promise.all([
        fetch(this.STAR_RAIL_RES_URL),
        this.fetchRelicSets(),
        this.fetchMainAffixes(),
        this.fetchSubAffixes(),
      ]);

      if (!response.ok) {
        throw new HttpException(
          'Error al obtener los datos de la API de Star Rail',
          HttpStatus.BAD_GATEWAY,
        );
      }

      const data = await response.json();

      const parsedRelics = []; // Array para almacenar las reliquias procesadas y luego guardarlas en la base de datos

      for (const key in data) {
        const item = data[key];

        parsedRelics.push({
          id: parseInt(item.id) || 0,
          setId: parseInt(item.set_id) || 0, // Fallback a 0 si no pertenece a ningún set
          name: resolveGender(item.name ?? ''),
          rarity: Number(item.rarity) || 0,
          type: item.type,
          maxLevel: Number(item.max_level) || 0,
          // Si el afijo falla o viene vacío, pasamos undefined para que TypeORM guarde un NULL
          mainAffixId: parseInt(item.main_affix_id) || undefined,
          subAffixId: parseInt(item.sub_affix_id) || undefined,
          icon: item.icon,
        });
      }

      await this.relicRepository.upsert(parsedRelics, ['id']); // Guarda o actualiza las reliquias en la base de datos usando upsert
      this.logger.log(
        'Reliquias sincronizadas con éxito:' + parsedRelics.length,
      );

      let savedSets: number | null = null;
      if (relicSets) {
        await this.relicSetRepository.upsert(relicSets, ['id']);
        savedSets = relicSets.length;
        this.logger.log(`Sets de reliquias sincronizados: ${savedSets}`);
      }

      let savedMainAffixes: number | null = null;
      if (mainAffixes) {
        await this.mainAffixRepository.upsert(mainAffixes, [
          'group_id',
          'affix_id',
        ]);
        savedMainAffixes = mainAffixes.length;
        this.logger.log(
          `Estadísticas principales sincronizadas: ${savedMainAffixes}`,
        );
      }

      let savedSubAffixes: number | null = null;
      if (subAffixes) {
        await this.subAffixRepository.upsert(subAffixes, [
          'group_id',
          'affix_id',
        ]);
        savedSubAffixes = subAffixes.length;
        this.logger.log(`Substats sincronizados: ${savedSubAffixes}`);
      }

      return {
        message: 'Sincronización exitosa',
        total: parsedRelics.length,
        sets: savedSets,
        main_affixes: savedMainAffixes,
        sub_affixes: savedSubAffixes,
      };
    } catch (error) {
      this.logger.error(
        'Error al sincronizar reliquias desde la API de Star Rail',
        error,
      );
      throw new HttpException(
        'Error al sincronizar reliquias desde la API de Star Rail',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getAllRelics() {
    try {
      return await this.relicRepository.find();
    } catch (error) {
      this.logger.error(
        'Error al obtener reliquias desde la base de datos',
        error,
      );
      throw new HttpException(
        'Error al obtener reliquias desde la base de datos',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getRelicBySet(setId: number) {
    const relic = await this.relicRepository.findOneBy({ setId: setId });

    // Si TypeORM devuelve null, lanzamos el error 404
    if (!relic) {
      throw new NotFoundException(
        `No se encontró ninguna reliquia con el set ID ${setId}`,
      );
    }

    return relic;
  }

  /**
   * Afijos posibles de las reliquias, con lo que hace falta para calcular los valores:
   * principal = `base + paso × nivel`; substat = `base × cantidad + paso × mejoras`, y cada
   * mejora suma de 0 a `pasosPorMejora` pasos. El editor de personajes recorre estos valores.
   */
  async getAffixes() {
    const order = { group_id: 'ASC', affix_id: 'ASC' } as const;
    const [principales, substats] = await Promise.all([
      this.mainAffixRepository.find({ order }),
      this.subAffixRepository.find({ order }),
    ]);
    const comun = (a: RelicMainAffix | RelicSubAffix) => ({
      grupo: a.group_id,
      afijo: a.affix_id,
      propiedad: a.property,
      nombre: a.name,
      esPorcentaje: a.is_percent,
      base: a.base,
      paso: a.step,
    });
    return {
      principales: principales.map(comun),
      substats: substats.map((a) => ({
        ...comun(a),
        pasosPorMejora: a.step_num,
      })),
    };
  }

  async getRelicById(id: number) {
    this.logger.log(`Buscando la reliquia con ID: ${id}`);

    const relic = await this.relicRepository.findOneBy({ id: id });

    // Si TypeORM devuelve null, lanzamos el error 404
    if (!relic) {
      throw new NotFoundException(
        `No se encontró ninguna reliquia con el ID ${id}`,
      );
    }

    // Si la encuentra, la devolvemos normalmente
    return relic;
  }

  async getRelicByName(searchTerm: string) {
    const relics = await this.relicRepository.find({
      where: {
        name: ILike(containsPattern(searchTerm)), // ILike permite búsqueda insensible a mayúsculas/minúsculas
      },
    });

    if (relics.length === 0) {
      throw new NotFoundException(
        `No se encontró ninguna reliquia con el nombre que contenga "${searchTerm}"`,
      );
    }
    return relics;
  }

  async getRelicSets({
    page,
    limit,
    name,
    planar,
  }: RelicSetQueryDto): Promise<PaginatedResult<RelicSet>> {
    const where: FindOptionsWhere<RelicSet> = {};
    if (name) where.name = ILike(containsPattern(name));
    if (planar !== undefined) where.is_planar = planar;

    const [data, total] = await this.relicSetRepository.findAndCount({
      where,
      order: { id: 'ASC' },
      take: limit,
      skip: (page - 1) * limit,
    });

    return {
      data,
      meta: { total, page, last_page: Math.ceil(total / limit) || 1 },
    };
  }

  async getRelicSetById(id: number) {
    const set = await this.relicSetRepository.findOneBy({ id });

    if (!set) {
      throw new NotFoundException(
        `No se encontró ningún set de reliquias con el ID ${id}`,
      );
    }

    return set;
  }
}
