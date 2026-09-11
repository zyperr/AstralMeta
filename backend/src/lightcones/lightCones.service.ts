import {
  Injectable,
  Logger,
  HttpStatus,
  HttpException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository, Raw } from 'typeorm'; // Importa Raw si vas a usar unaccent luego
import { BaseService } from '../common/base.service.js';
import { LightCone } from '../entities/lightCone.entity.js';

@Injectable()
export class LightConesService extends BaseService<LightCone> {
  private readonly logger = new Logger(LightConesService.name);
  
  private readonly URL_BASE = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/light_cones.json';
  private readonly URL_RANKS = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/light_cone_ranks.json';
  private readonly URL_PROMOTIONS = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/light_cone_promotions.json';

  constructor(
    @InjectRepository(LightCone)
    private readonly lightConesRepository: Repository<LightCone>,
  ) {
    super(lightConesRepository);
  }

  async syncLightConesData() {
    try {
      // Disparamos las 3 peticiones al mismo tiempo (Concurrencia)
      const [resBase, resRanks, resPromotions] = await Promise.all([
        fetch(this.URL_BASE),
        fetch(this.URL_RANKS),
        fetch(this.URL_PROMOTIONS),
      ]);

      // Parseamos los 3 JSONs simultáneamente
      const [dataBase, dataRanks, dataPromotions] = await Promise.all([
        resBase.json(),
        resRanks.json(),
        resPromotions.json(),
      ]);

      const parsedLightCones = [];

      //Iteramos sobre la base y cruzamos los datos usando la key (el ID)
      for (const key in dataBase) {
        const item = dataBase[key];
        const coneId = item.id;

        parsedLightCones.push({
          id: parseInt(coneId) || 0,
          name: item.name,
          rarity: Number(item.rarity) || 0,
          path: item.path,
          desc: item.desc,
          icon: item.icon || '', // Corregí 'item: item.icon' a 'icon'
          portrait: item.portrait,
          
          // Inyectamos los datos de los otros JSONs (o un objeto vacío si no existen)
          superimpositions: dataRanks[coneId] || {},
          promotions: dataPromotions[coneId] || {},
        });
      }

      await this.lightConesRepository.upsert(parsedLightCones, ['id']);

      this.logger.log(`LightCones sincronizados con éxito: ${parsedLightCones.length}`);
      
      return {
        message: "Sincronización Exitosa",
        count: parsedLightCones.length,
      }
    } catch (err) {
      this.logger.error('Error al sincronizar Light Cones desde la API', err);
      throw new HttpException(
        'Error al sincronizar Light Cones desde la API',
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async getLightCones(page: number, limit: number, name?: string, desc?: string){
    const where: any = {};
    if(name) where.name = ILike(`%${name}%`);
    if(desc) where.desc = ILike(`%${desc}%`);

    return this.paginate(page, limit, where);
  }


  async getCompatibleConesForCharacters(characterPath: string){
    return await this.lightConesRepository.find({where: { path: ILike(`%${characterPath}%`)},
      
      order: {rarity: 'DESC'}
    
    })
  }
}