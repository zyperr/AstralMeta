import {
  Injectable,
  Logger,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { ILike, Repository } from 'typeorm';
import { Item } from '../entities/items.entity.js';
import { BaseService } from '../common/base.service.js';
import { toStarRailResUrl } from '../common/star-rail-res.js';

@Injectable()
export class ItemsService extends BaseService<Item> {
  private readonly logger = new Logger(ItemsService.name);
  private readonly STAR_RAIL_RES_URL_ITEMS =
    'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/items.json';

  constructor(
    @InjectRepository(Item)
    private readonly itemsRepository: Repository<Item>,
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
          sub_type: item.sub_type,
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

    if(name) where.name = ILike(`%${name}%`);

    if(type) where.type = type;


    return this.paginate(page, limit, where);
  }
}
