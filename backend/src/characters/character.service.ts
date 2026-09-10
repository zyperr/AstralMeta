import { Injectable, Logger, HttpException, HttpStatus, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Repository } from 'typeorm';
import { Character } from '../entities/character.entity.js';
 import { ApiCharacterPromotion } from '../interfaces/character/character.interfaces.js';
import { PaginatedResult } from '../interfaces/pagination/pagination.interface.js';
import { BaseService } from '../common/base.service.js';
@Injectable()
export class CharacterService  extends BaseService<Character>{
    private readonly logger = new Logger(CharacterService.name);

    private readonly STAR_RAIL_RES_URL = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/characters.json';
    private readonly PROMOTIONS_URL = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/character_promotions.json';
    private readonly START_RAIL_START_URL = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/';

   constructor(
        @InjectRepository(Character)
        private readonly characterRepository: Repository<Character>
    ) {
        // Inicializamos la clase padre pasándole el repositorio
        super(characterRepository);
    }

    async syncCharactersFromApi() {
        try {
            this.logger.log('Conectando a la API de Star Rail para descargar personajes y promociones...');

            // Usamos Promise.all para descargar ambos JSON al mismo tiempo
            const [charsResponse, promosResponse] = await Promise.all([
                fetch(this.STAR_RAIL_RES_URL),
                fetch(this.PROMOTIONS_URL)
            ]);

            if (!charsResponse.ok || !promosResponse.ok) {
                throw new HttpException('Error al obtener los datos de la API de Star Rail', HttpStatus.BAD_GATEWAY);
            }

            const rawChars = await charsResponse.json();
            const rawPromos: Record<string, ApiCharacterPromotion> = await promosResponse.json();


            const parsedCharacters = [];


            for (const key in rawChars) {
                const char = rawChars[key];
                // Obtenemos los datos de promoción usando el mismo ID del personaje (key)
                const promoData = rawPromos[key]; 

                let promotions:any  = [];

                if (promoData && promoData.values) {
                    // Mapeamos los 7 niveles de ascensión
                    promotions = promoData.values.map((val, index) => {
                        // Obtenemos los materiales correspondientes a este nivel (índice)
                        const materials = promoData.materials[index] || [];

                        return {
                            ascension_level: index, // 0 al 6
                            hp_base: val.hp.base,
                            hp_step: val.hp.step,
                            atk_base: val.atk.base,
                            atk_step: val.atk.step,
                            def_base: val.def.base,
                            def_step: val.def.step,
                            spd_base: val.spd.base,
                            spd_step: val.spd.step,
                            taunt_base: val.taunt.base,
                            taunt_step: val.taunt.step,
                            crit_rate_base: val.crit_rate.base,
                            crit_rate_step: val.crit_rate.step,
                            crit_dmg_base: val.crit_dmg.base,
                            crit_dmg_step: val.crit_dmg.step,
                            // Mapeamos los materiales requeridos
                            materials: materials.map((mat) => ({
                                item_id: mat.id,
                                quantity: mat.num
                            }))
                        };
                    });
                }

                parsedCharacters.push({
                    id: Number(char.id),
                    name: char.name,
                    rarity: char.rarity,
                    path: char.path,
                    element: char.element,
                    max_sp: char.max_sp,
                    ranks: char.ranks,
                    skills: char.skills,
                    skill_trees: char.skill_trees,
                    icon: this.START_RAIL_START_URL + char.icon,
                    preview: this.START_RAIL_START_URL + char.preview,
                    portrait: this.START_RAIL_START_URL + char.portrait,
                    promotions: promotions // TypeORM lo guarda en cascada
                });
            }

            try {
                // Un solo save procesa las 3 tablas relacionales
                await this.characterRepository.save(parsedCharacters);
            } catch (dbError) {
                this.logger.error('Error de TypeORM al guardar en PostgreSQL', dbError);
                throw new HttpException('Fallo al guardar los personajes en la base de datos', HttpStatus.INTERNAL_SERVER_ERROR);
            }

            this.logger.log(`Se procesaron y guardaron ${parsedCharacters.length} personajes con sus promociones exitosamente.`);

            return {
                message: "Sincronización y guardado en BD exitosos",
                total: parsedCharacters.length
            };

        } catch (error) {
            if (error instanceof HttpException) {
                throw error;
            }
            this.logger.error('Error inesperado durante la sincronización', error);
            throw new HttpException('Error interno del servidor', HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }
    
    async getFilteredAndPaginated(page: number, limit: number, name?: string, element?: string, path?: string) {
        // 1. Armas únicamente los filtros
        const where: any = {};
        
        if (name) where.name = ILike(`%${name}%`);
       if (element) where.element = ILike(element);
        if (path) where.path = ILike(path);

        // 2. Ejecutas el método paginate() heredado de BaseService
        return this.paginate(page, limit, where);
    }


    async getByName(name:string){
        
        const  character = await this.characterRepository.find({
            where:{
              name: ILike(`%${name}%`)
            } 
            
        })
        if(character.length ===0 ){
            throw new NotFoundException(`Parece que el personaje de nombre: ${name} no existe`)
        }

        return character
    }
    async getById(id: number) {
        // this.repository viene heredado de tu BaseService
        const character = await this.repository.findOne({
            where: { id },
            relations: {
                promotions:true
            }, // Traemos las stats matemáticas
            order: {
                promotions: {
                    ascension_level: 'ASC' // Garantizamos el orden del 0 al 6
                }
            }
        });

        if (!character) {
            throw new HttpException('Personaje no encontrado', HttpStatus.NOT_FOUND);
        }

        return character;
    }
}