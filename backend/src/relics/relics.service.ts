import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Relic } from './relics.entity.js';

@Injectable()
export class RelicService {
  private readonly logger = new Logger(RelicService.name);
  private readonly STAR_RAIL_RES_URL =
    'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/relics.json';

  constructor(
    @InjectRepository(Relic)
    private readonly relicRepository: Repository<Relic>, // Inyecta el repositorio de TypeORM para la entidad Relic
  ) {}

  async syncRelicsFromApi() {
    this.logger.log(
      'Conectando a la API de Star Rail para sincronizar reliquias...',
    );

    try {
      const response = await fetch(this.STAR_RAIL_RES_URL);

      if (!response.ok) {
        throw new HttpException(
          'Error al obtener los datos de la API de Star Rail',
          HttpStatus.BAD_GATEWAY,
        );
      }

      const data = await response.json();

      this.logger.log('Datos de la API', data);

      const parsedRelics = []; // Array para almacenar las reliquias procesadas y luego guardarlas en la base de datos

      for (const key in data) {
        const item = data[key];

        parsedRelics.push({
          id: parseInt(item.id) || 0,
          setId: parseInt(item.set_id) || 0, // Fallback a 0 si no pertenece a ningún set
          name: item.name,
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

      return {
        message: 'Sincronización exitosa',
        total: parsedRelics.length,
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
    try {
      return await this.relicRepository.find({ where: { setId } });
    } catch (error) {
      this.logger.error(
        'Error al obtener reliquias por set desde la base de datos',
        error,
      );
      throw new HttpException(
        'Error al obtener reliquias por set desde la base de datos',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getRelicById(id: number) {
    try {
      return this.relicRepository.findOne({ where: { id } });
    } catch (error) {
      this.logger.error(
        'Error al obtener reliquia por id desde la base de datos',
        error,
      );
      throw new HttpException(
        'Error al obtener reliquia por id desde la base de datos',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
