import { Injectable, Logger, HttpException, HttpStatus, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, In, Repository, type FindOptionsWhere } from 'typeorm';
import { Character } from '../entities/character.entity.js';
import type {
    ApiCharacter,
    ApiCharacterPromotion,
    ApiCharacterRank,
    ApiSkill,
    ApiSkillTree
} from '../interfaces/api_interfaces/star-rail-api.interfaces.js';

import { BaseService } from '../common/base.service.js';
import { containsPattern, escapeLike } from '../common/like.js';
import { SkillService } from '../skills/services/skills.service.js';
import { SkillTreeService } from '../skills/services/skillTrees.service.js';
import { DimbreathService } from '../dimbreath/dimbreath.service.js';
import type { DimbreathItemAvatarRow, DimbreathRankRow, DimbreathSkillRow } from '../interfaces/api_interfaces/dimbreath.interfaces.js';
import { extractTextMapEntries, parseHashesAsStrings, TEXT_MAP_ES_PATH } from '../dimbreath/text-map.js';
import { buildIntroMap, introHashesById } from './utils/character-intro.js';
import { buildRanksByCharacter, rankTextKeys } from './utils/character-ranks.js';
import { buildSkillCombatMap } from './utils/skill-combat.js';
import { sortCharacterRelations } from './utils/sort-relations.js';
import { dedupeTrailblazers } from './utils/trailblazer.js';
import { buildMaterialsInfo, collectMaterialItemIds, type MaterialInfo } from './utils/materials-info.js';
import { Item } from '../entities/items.entity.js';
import { CharacterSkill } from '../entities/character_skills.entities.js';
import { buildUsesEnergyMap, type EnergyRow } from './utils/uses-energy.js';
import { BuildsService } from '../builds/builds.service.js';
import { SummariesService } from '../summaries/summaries.service.js';
import { STAR_RAIL_RES_BASE_URL } from '../common/star-rail-res.js';

import { buildCharacters, type ParsedCharacter } from './utils/character-entity.js';

/** Fuentes que se descargan en paralelo para sincronizar los personajes. */
interface CharacterSyncSources {
    charsResponse: Response;
    promosResponse: Response;
    rawSkills: Record<string, ApiSkill>;
    rawTrees: Record<string, ApiSkillTree>;
    mainCombatRows: DimbreathSkillRow[] | null;
    ldCombatRows: DimbreathSkillRow[] | null;
    servantCombatRows: DimbreathSkillRow[] | null;
    itemAvatarRaw: string | null;
    // Contenedor mutable del TextMap (~65 MB): nadie debe copiar `raw` a otra variable
    textMapHolder: { raw: string | null };
    rankRows: DimbreathRankRow[] | null;
    rankIcons: Record<string, ApiCharacterRank> | null;
}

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
        private readonly dimbreathService: DimbreathService,
        private readonly buildsService: BuildsService,
        private readonly summariesService: SummariesService
    ) {
        // Inicializamos la clase padre pasándole el repositorio
        super(characterRepository);
    }

    async syncCharactersFromApi() {
        try {
            this.logger.log('Conectando a la API de Star Rail para descargar la data completa...');

            const sources = await this.fetchSources();
            const { rawChars, rawPromos, combat } = await this.prepareCoreData(sources);
            const { introResult, ranksResult } = this.resolveTexts(sources, rawChars);

            const parsedCharacters = buildCharacters(
                rawChars,
                rawPromos,
                sources.rawSkills,
                sources.rawTrees,
                combat,
                introResult,
                ranksResult,
                this.START_RAIL_START_URL
            );

            // Unificamos los pares masculino/femenino del Trazacaminos
            const { characters, removedIds } = dedupeTrailblazers(parsedCharacters);

            await this.persistCharacters(characters, removedIds);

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

    /** Descarga todas las fuentes en paralelo. */
    private async fetchSources(): Promise<CharacterSyncSources> {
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

        return { charsResponse, promosResponse, rawSkills, rawTrees, mainCombatRows, ldCombatRows, servantCombatRows, itemAvatarRaw, textMapHolder, rankRows, rankIcons };
    }

    /** Avisa de las fuentes opcionales que faltan, arma el mapa de combate y lee los personajes y promociones. */
    private async prepareCoreData(sources: CharacterSyncSources) {
        const { charsResponse, promosResponse, mainCombatRows, ldCombatRows, servantCombatRows, rankIcons } = sources;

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
        const rawChars = (await charsResponse.json()) as Record<string, ApiCharacter>;
        const rawPromos = (await promosResponse.json()) as Record<string, ApiCharacterPromotion>;

        return { rawChars, rawPromos, combat };
    }

    /** Resuelve introducciones y eidolones a partir del TextMap, que se libera apenas se extraen los textos. */
    private resolveTexts(
        sources: CharacterSyncSources,
        rawChars: Record<string, ApiCharacter>
    ): { introResult: ReturnType<typeof buildIntroMap> | null; ranksResult: ReturnType<typeof buildRanksByCharacter> | null } {
        const { itemAvatarRaw, textMapHolder, rankRows, rawSkills, rankIcons } = sources;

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

        return { introResult, ranksResult };
    }

    /** Guarda los personajes y después elimina los registros duplicados del Trazacaminos. */
    private async persistCharacters(characters: ParsedCharacter[], removedIds: number[]): Promise<void> {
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
    }
    
    async getFilteredAndPaginated(page: number, limit: number, name?: string, element?: string, path?: string) {
        // 1. Armas únicamente los filtros
        const where: FindOptionsWhere<Character> = {};
        
        if (name) where.name = ILike(containsPattern(name));
       if (element) where.element = ILike(escapeLike(element));
        if (path) where.path = ILike(escapeLike(path));

        // 2. Ejecutas el método paginate() heredado de BaseService
        const result = await this.paginate(page, limit, where);

        // Una consulta agregada solo con los ids de la página (sin cargar las habilidades)
        const ids = result.data.map((character) => character.id);
        const usesEnergy = await this.findUsesEnergy(ids);
        return {
            ...result,
            data: result.data.map((character) => ({ ...character, uses_energy: usesEnergy.get(character.id) ?? true }))
        };
    }

    /** Si la definitiva de cada personaje usa energía (misma regla que usesEnergy() de la web). */
    private async findUsesEnergy(ids: number[]): Promise<Map<number, boolean>> {
        if (ids.length === 0) return new Map();
        const rows = await this.characterRepository.manager
            .createQueryBuilder(CharacterSkill, 's')
            .select('s.character_id', 'character_id')
            .addSelect('COUNT(s.break_main)', 'known')
            .addSelect('COUNT(*) FILTER (WHERE s.break_main IS NOT NULL AND s.energy_gain > 0)', 'gains')
            .where('s.character_id IN (:...ids)', { ids })
            .andWhere("s.type_text <> ''")
            .groupBy('s.character_id')
            .getRawMany<EnergyRow>();
        return buildUsesEnergyMap(ids, rows);
    }


    async getByName(name:string){
        
        const  character = await this.characterRepository.find({
            where:{
              name: ILike(containsPattern(name))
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
            // Con el JOIN por defecto las listas se combinan entre sí: 44.064 filas para Seele.
            relationLoadStrategy: 'query',
            relations: {
                promotions: {
                    materials: true 
                }, 
                skills: true,      
                skill_trees: true,
                ranks: true
            }
        });

        if (!character) {
            throw new HttpException('Personaje no encontrado', HttpStatus.NOT_FOUND);
        }
        sortCharacterRelations(character);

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

        const [builds, summary] = await Promise.all([
            this.buildsService.getForCharacter(character),
            this.summariesService.getForCharacter(id)
        ]);

        return { ...character, intro: extra?.intro ?? null, materials_info: materialsInfo, builds, summary };
    }
}