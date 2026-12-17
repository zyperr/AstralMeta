import { Injectable, Logger, HttpException, HttpStatus, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, In, Repository } from 'typeorm';
import { Character } from '../entities/character.entity.js';
import { CharacterRank } from '../entities/character-rank.entity.js';
 import { ApiCharacter, 
    ApiCharacterPromotion,
    ApiCharacterRank} from '../interfaces/api_interfaces/star-rail-api.interfaces.js';

import { BaseService } from '../common/base.service.js';
import { SkillService } from '../skills/services/skills.service.js';
import { SkillTreeService } from '../skills/services/skillTrees.service.js';
import { DimbreathService } from '../dimbreath/dimbreath.service.js';
import type { DimbreathItemAvatarRow, DimbreathRankRow, DimbreathSkillRow } from '../interfaces/api_interfaces/dimbreath.interfaces.js';
import { extractTextMapEntries, parseHashesAsStrings, TEXT_MAP_ES_PATH } from '../dimbreath/text-map.js';
import { buildIntroMap, introHashesById } from './utils/character-intro.js';
import { buildRanksByCharacter, rankTextKeys } from './utils/character-ranks.js';
import { buildSkillCombatMap, EMPTY_SKILL_COMBAT } from './utils/skill-combat.js';
import { dedupeTrailblazers } from './utils/trailblazer.js';
import { buildMaterialsInfo, collectMaterialItemIds, type MaterialInfo } from './utils/materials-info.js';
import { Item } from '../entities/items.entity.js';
import { STAR_RAIL_RES_BASE_URL } from '../common/star-rail-res.js';

import { DeepPartial } from 'typeorm'; // <-- Importa DeepPartial

type ParsedCharacter = DeepPartial<Character> & {
    id: number;
    name: string;
    path: string;
    element: string;
    icon: string;
    preview: string;
    portrait: string;
    intro?: string | null;
    ranks?: DeepPartial<CharacterRank>[];
};

@Injectable()
export class CharacterService  extends BaseService<Character>{
    private readonly logger = new Logger(CharacterService.name);

    private readonly STAR_RAIL_RES_URL = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/characters.json';
    private readonly PROMOTIONS_URL = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/character_promotions.json';
    private readonly RANKS_URL = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/character_ranks.json';
    private readonly START_RAIL_START_URL = STAR_RAIL_RES_BASE_URL;

   constructor(
        @InjectRepository(Character)
        private readonly characterRepository: Repository<Character>,
        @InjectRepository(Item)
        private readonly itemsRepository: Repository<Item>,
        private readonly skillService: SkillService,           
        private readonly skillTreeService: SkillTreeService,
        private readonly dimbreathService: DimbreathService
    ) {
        // Inicializamos la clase padre pasándole el repositorio
        super(characterRepository);
    }

   async syncCharactersFromApi() {
        try {
            this.logger.log('Conectando a la API de Star Rail para descargar la data completa...');

            // Descargamos TODO en paralelo
            const [charsResponse, promosResponse, rawSkills, rawTrees, mainCombatRows, ldCombatRows, servantCombatRows, itemAvatarRaw, textMapHolder, rankRows, rankIcons] = await Promise.all([
                fetch(this.STAR_RAIL_RES_URL),
                fetch(this.PROMOTIONS_URL),
                this.skillService.fetchExternalSkills(), // Devuelve Record<string, ApiSkill>
                this.skillTreeService.fetchExternalTrees(), // Devuelve Record<string, ApiSkillTree>
                this.dimbreathService.fetchExcel<DimbreathSkillRow[]>('AvatarSkillConfig.json'),
                this.dimbreathService.fetchExcel<DimbreathSkillRow[]>('AvatarSkillConfigLD.json'),
                this.dimbreathService.fetchExcel<DimbreathSkillRow[]>('AvatarServantSkillConfig.json'),
                this.dimbreathService.fetchText('ExcelOutput/ItemConfigAvatar.json'),
                // El TextMap pesa ~65 MB: se devuelve dentro de un contenedor mutable para poder soltar
                // el texto crudo apenas se extraen los textos (ninguna variable lo retiene después)
                this.dimbreathService.fetchText(TEXT_MAP_ES_PATH).then((raw): { raw: string | null } => ({ raw })),
                this.dimbreathService.fetchExcel<DimbreathRankRow[]>('AvatarRankConfig.json'),
                // Iconos reales de los eidolones (tolerante a fallos: si no baja se usa el patrón <id>_rank<N>.png)
                fetch(this.RANKS_URL)
                    .then((r) => (r.ok ? (r.json() as Promise<Record<string, ApiCharacterRank>>) : null))
                    .catch(() => null)
            ]);

            if (!rankIcons) {
                this.logger.warn('No se pudo descargar character_ranks.json de StarRailRes: los iconos de eidolones usan el patrón <id>_rank<N>.png');
            }

            if (!mainCombatRows) {
                this.logger.warn('No se pudo descargar AvatarSkillConfig.json de Dimbreath: las habilidades se guardan sin datos de combate');
            }
            if (!servantCombatRows) {
                this.logger.warn('No se pudo descargar AvatarServantSkillConfig.json de Dimbreath: las habilidades de los mnemoduendes se guardan sin datos de combate');
            }
            // Prioridad: principal > colaboraciones (LD) > mnemoduendes (servant)
            const combat = buildSkillCombatMap(mainCombatRows, ldCombatRows, servantCombatRows);

            if (!charsResponse.ok || !promosResponse.ok) {
                throw new HttpException('Error al obtener los datos de la API de Star Rail', HttpStatus.BAD_GATEWAY);
            }

            // Aplicamos las interfaces a las respuestas crudas
            const rawChars: Record<string, ApiCharacter> = await charsResponse.json();
            const rawPromos: Record<string, ApiCharacterPromotion> = await promosResponse.json();

            // Introducciones: id de personaje -> hash (ItemConfigAvatar). Si falla, no se toca la intro guardada.
            let introHashes: Map<number, string> | null = null;
            if (itemAvatarRaw && textMapHolder.raw) {
                try {
                    introHashes = introHashesById(parseHashesAsStrings(itemAvatarRaw) as DimbreathItemAvatarRow[]);
                } catch (parseError) {
                    this.logger.warn(`No se pudo interpretar ItemConfigAvatar.json: ${parseError instanceof Error ? parseError.message : String(parseError)}`);
                }
            } else {
                this.logger.warn('No se pudo descargar ItemConfigAvatar.json o TextMapES.json de Dimbreath: no se actualizan las introducciones');
            }

            // Eidolones: si falta AvatarRankConfig o el TextMap no se tocan los guardados
            const ranksRows = Array.isArray(rankRows) && textMapHolder.raw ? rankRows : null;
            if (!ranksRows) {
                this.logger.warn('No se pudo descargar AvatarRankConfig.json o TextMapES.json de Dimbreath: no se actualizan los eidolones');
            }

            // Se junta el conjunto de hashes necesarios (intros y eidolones) y se extrae del TextMap una sola vez
            const neededHashes = new Set<string>();
            for (const hash of introHashes?.values() ?? []) neededHashes.add(hash);
            if (ranksRows) {
                for (const hash of rankTextKeys(ranksRows)) neededHashes.add(hash);
            }

            let textMap = new Map<string, string>();
            if (textMapHolder.raw) {
                textMap = extractTextMapEntries(textMapHolder.raw, neededHashes);
            }
            // Liberamos el texto crudo (~65 MB) para que el GC lo recoja antes de guardar
            textMapHolder.raw = null;

            let introResult: ReturnType<typeof buildIntroMap> | null = null;
            if (introHashes) {
                introResult = buildIntroMap(Object.keys(rawChars).map(Number), introHashes, textMap);
                this.logger.log(`Se resolvieron ${introResult.intros.size} introducciones de personajes`);
                if (introResult.missing.length) {
                    this.logger.warn(`Personajes sin introducción: ${introResult.missing.join(', ')}`);
                }
            }

            let ranksResult: ReturnType<typeof buildRanksByCharacter> | null = null;
            if (ranksRows) {
                ranksResult = buildRanksByCharacter(ranksRows, textMap, rawSkills, this.START_RAIL_START_URL, rankIcons);
                const total = [...ranksResult.ranks.values()].reduce((sum, list) => sum + list.length, 0);
                this.logger.log(`Se resolvieron ${total} eidolones de ${ranksResult.ranks.size} personajes`);
                if (ranksResult.missingText.length) {
                    this.logger.warn(`Eidolones sin texto en el TextMap: ${ranksResult.missingText.join(', ')}`);
                }
                if (rankIcons && ranksResult.iconFallback.length) {
                    this.logger.warn(`Eidolones sin icono en character_ranks.json (se usó el patrón de respaldo): ${ranksResult.iconFallback.join(', ')}`);
                }
                if (ranksResult.unresolvedRefs.length) {
                    this.logger.warn(`Eidolones con referencia a habilidad sin resolver (se limpió el texto): ${ranksResult.unresolvedRefs.join(', ')}`);
                }
            }

            const parsedCharacters: ParsedCharacter[] = [];

            for (const key in rawChars) {
                const char = rawChars[key];
                
                // 1. Procesar Promociones (Tu lógica original intacta)
                const promoData = rawPromos[key]; 
                let promotions: any = [];

                if (promoData && promoData.values) {
                    promotions = promoData.values.map((val, index) => {
                        const materials = promoData.materials[index] || [];
                        return {
                            ascension_level: index,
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
                            materials: materials.map((mat) => ({
                                item_id: Number(mat.id), 
                                quantity: mat.num
                            }))
                        };
                    });
                }

                // 2. Procesar Habilidades de Combate (Skills)
                const characterSkills: any[] = [];
                for (const skillId of char.skills) {
                    const s = rawSkills[skillId];
                    if (s) {
                        characterSkills.push({
                            id: Number(s.id),
                            name: s.name,
                            max_level: s.max_level,
                            element: s.element,
                            type_text: s.type_text,
                            effect_text: s.effect_text,
                            desc: s.desc,
                            params: s.params,
                            icon: this.START_RAIL_START_URL + s.icon,
                            ...(combat.get(Number(s.id)) ?? EMPTY_SKILL_COMBAT)
                        });
                    }
                }

                // 3. Procesar Árbol Visual (Skill Trees)
                const characterTrees: any[] = [];
                for (const treeId of char.skill_trees) {
                    const t = rawTrees[treeId];
                    if (t) {
                        characterTrees.push({
                            id: Number(t.id),
                            max_level: t.max_level,
                            anchor: t.anchor,
                            pre_points: t.pre_points.map(Number),
                            levels: t.levels.map((level:any) => ({
                                ...level,
                                materials: level.materials.map((mat:any) => ({
                                    item_id: Number(mat.id),
                                    quantity: mat.num
                                }))
                            })),
                            icon: t.icon ? (this.START_RAIL_START_URL + t.icon) : null
                        });
                    }
                }
                // 4. Ensamblar la entidad principal
                parsedCharacters.push({
                    id: Number(char.id),
                    name: char.name,
                    rarity: char.rarity,
                    path: char.path,
                    element: char.element,
                    max_sp: char.max_sp,
                    ...(introResult ? { intro: introResult.intros.get(Number(char.id)) ?? null } : {}),
                    ...(ranksResult ? { ranks: ranksResult.ranks.get(Number(char.id)) ?? [] } : {}),
                    icon: this.START_RAIL_START_URL + char.icon,
                    preview: this.START_RAIL_START_URL + char.preview,
                    portrait: this.START_RAIL_START_URL + char.portrait,
                    promotions: promotions,
                    skills: characterSkills,
                    skill_trees: characterTrees
                });
            }

            // Unificamos los pares masculino/femenino del Trazacaminos
            const { characters, removedIds } = dedupeTrailblazers(parsedCharacters);

            try {
                await this.characterRepository.save(characters);
            } catch (dbError) {
                this.logger.error('Error de TypeORM al guardar en PostgreSQL', dbError);
                throw new HttpException('Fallo al guardar los personajes en la base de datos', HttpStatus.INTERNAL_SERVER_ERROR);
            }

            if (removedIds.length) {
                try {
                    await this.characterRepository.delete({ id: In(removedIds) });
                } catch (dbError) {
                    this.logger.error('Error de TypeORM al eliminar los duplicados del Trazacaminos', dbError);
                    throw new HttpException('Fallo al eliminar los registros duplicados del Trazacaminos', HttpStatus.INTERNAL_SERVER_ERROR);
                }
                this.logger.log(`Se eliminaron ${removedIds.length} registros duplicados del Trazacaminos`);
            }

            this.logger.log(`Se procesaron y guardaron ${characters.length} personajes exitosamente.`);

            return {
                message: "Sincronización y guardado en BD exitosos",
                total: characters.length,
                removed: removedIds.length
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
                promotions: {
                    materials: true 
                }, 
                skills: true,      
                skill_trees: true,
                ranks: true
            },
            order: {
                promotions: {
                    ascension_level: 'ASC' 
                },
                skills: {
                    id: 'ASC' 
                },
                skill_trees: {
                    id: 'ASC'
                },
                ranks: {
                    rank: 'ASC'
                }
            }
        });

        if (!character) {
            throw new HttpException('Personaje no encontrado', HttpStatus.NOT_FOUND);
        }

        // intro es select:false: se pide aparte
        const extra = await this.repository.findOne({
            where: { id },
            select: { id: true, intro: true }
        });

        // Datos de los ítems usados en materiales (ascensión y rastros), en una sola consulta
        const itemIds = collectMaterialItemIds(character.promotions, character.skill_trees);
        let materialsInfo: Record<number, MaterialInfo> = {};
        if (itemIds.length) {
            const items = await this.itemsRepository.find({
                where: { id: In(itemIds) },
                select: { id: true, name: true, rarity: true, icon: true }
            });
            const { info, missing } = buildMaterialsInfo(itemIds, items);
            materialsInfo = info;
            if (missing.length) {
                this.logger.warn(`Personaje ${id}: ítems de materiales que no están en items: ${missing.join(', ')}`);
            }
        }

        return { ...character, intro: extra?.intro ?? null, materials_info: materialsInfo };
    }
}