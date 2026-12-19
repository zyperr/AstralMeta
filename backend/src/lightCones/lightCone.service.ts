import {
  Injectable,
  Logger,
  HttpStatus,
  HttpException,
  NotFoundException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository, Raw } from 'typeorm';

import { BaseService } from '../common/base.service.js';
import { containsPattern } from '../common/like.js';

import { LightCones } from './lightCone.entity.js';

@Injectable()
export class LightConesService extends BaseService<LightCones> {
  private readonly logger = new Logger(LightConesService.name);

  private async fetchJson<T>(url: string): Promise<T> {
    const res = await fetch(url);

    if (!res.ok) {
      throw new Error(
        `No se pudo obtener ${url} (${res.status} ${res.statusText})`,
      );
    }

    return (await res.json()) as T;
  }

  private readonly LIGHT_CONES_URL_BASE =
    'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/light_cones.json';
  private readonly LIGHT_CONES_URL_RANKS =
    'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/light_cone_ranks.json';
  private readonly LIGHT_CONES_URL_PROMOTIONS =
    'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/light_cone_promotions.json';

  constructor(
    @InjectRepository(LightCones)
    private readonly lightConesRepository: Repository<LightCones>,
  ) {
    super(lightConesRepository);
  }

  async syncLightConesData() {
    try {
      const parsedLightCones = [];

      const [dataBase, dataRanks, dataPromotions] = await Promise.all([
        this.fetchJson<Record<string, any>>(this.LIGHT_CONES_URL_BASE),
        this.fetchJson<Record<string, any>>(this.LIGHT_CONES_URL_RANKS),
        this.fetchJson<Record<string, any>>(this.LIGHT_CONES_URL_PROMOTIONS),
      ]);

      for (const key in dataBase) {
        const item = dataBase[key];
        const coneId = item.id;

        const ranksData = dataRanks[coneId] || {};
        const promotionData = dataPromotions[coneId] || {};

        parsedLightCones.push({
          id: parseInt(coneId) || 0,

          name: item.name,

          rarity: Number(item.rarity) || 0,
          path: item.path,

          desc: item.desc,

          icon: item.icon || '',
          portrait: item.portrait || '',
          preview: item.preview || '',

          //columnas separadas para facilitar busqueda

          skillName: ranksData.skill || '',

          skillDesc: ranksData.desc || '',

          // matematica de promotion y superimposition en un jsonb para traerla solo en una peticion

          superimpositions: ranksData,

          promotions: promotionData,
        });
      }

      // insersion, actualizando los existentes en base al id; si no hay ningun cambio simplemente no hace nada
      await this.lightConesRepository.upsert(parsedLightCones, ['id']);

      this.logger.log(
        `LightCones sincronizados con éxito: ${parsedLightCones.length}`,
      );

      return {
        message: 'Sincronización Exitosa',
        count: parsedLightCones.length,
      };
    } catch (err) {
      this.logger.error('Error al sincronizar Light Cones desde la API', err);
      throw new HttpException(
        'Error al sincronizar Light Cones desde la API',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getLightCones(
    page: number,
    limit: number,
    name?: string,
    desc?: string,
    path?: string,
  ) {
    const where: any = {};

    if (name) where.name = ILike(containsPattern(name));
    if (desc) where.desc = ILike(containsPattern(desc));
    if (path)
      where.path = Raw(
        (alias) => `unaccent(${alias}) ILIKE unaccent(:pathPattern)`,
        { pathPattern: containsPattern(path) },
      );

    return this.paginate(page, limit, where);
  }

  async getLightConeById(id: number) {
    const lightCone = await this.repository.findOneBy({ id: id });

    if (!lightCone) {
      throw new NotFoundException(
        `No se encontró ningun cono de luz con el ID ${id}`,
      );
    }

    // Si la encuentra, la devolvemos normalmente
    return lightCone;
  }
}
