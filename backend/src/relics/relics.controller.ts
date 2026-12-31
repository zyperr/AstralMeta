import {Controller, Get, Param, Post, Query} from '@nestjs/common';
import {RelicService} from './relics.service.js';
import {AdminOrApiKey} from '../auth/admin-or-api-key.decorator.js';
import {IdParamDto} from '../common/dto/id-param.dto.js';
import {RelicQueryDto} from './dto/relic-query.dto.js';
import {RelicSetParamDto} from './dto/relic-set-param.dto.js';
import {RelicSetQueryDto} from './dto/relic-set-query.dto.js';
import {WebCacheService} from '../webCache/web-cache.service.js';
import { Public } from '../auth/public.decorator.js';


@Controller('relics')
    export class RelicController{
        constructor(
            private readonly relicService: RelicService,
            private readonly webCache: WebCacheService,
        ){}


        @AdminOrApiKey()
        @Post('sync')
        async syncData(){
            const result = await this.relicService.syncRelicsFromApi();
            // Los sets se ven en las builds del detalle de personaje.
            await this.webCache.revalidate(['characters']);
            return result;
        }

        /** Afijos posibles para el editor de personajes (US-16, R39). */
        @Public()
        @Get('affixes')
        async getAffixes(){
            return this.relicService.getAffixes();
        }

        @Public()
        @Get('sets')
        async getRelicSets(@Query() query: RelicSetQueryDto){
            return this.relicService.getRelicSets(query);
        }
        @Public()
        @Get('sets/:id')
        async getRelicSetById(@Param() { id }: IdParamDto){
            return this.relicService.getRelicSetById(id);
        }


        @Public()
        @Get()
        async getAllRelics(@Query() { name }: RelicQueryDto){
            if(name){
                return this.relicService.getRelicByName(name);
            }
            return this.relicService.getAllRelics();
        }
        @Public()
        @Get('by-set/:setId')
        async getRelicBySet(@Param() { setId }: RelicSetParamDto){
            return this.relicService.getRelicBySet(setId);
        }
        @Public()
        @Get('by-id/:id')
        // El ValidationPipe global convierte 'id' a entero (IdParamDto) antes de llegar acá.
        async getRelicById(@Param() { id }: IdParamDto){
            return this.relicService.getRelicById(id);
        }
    }