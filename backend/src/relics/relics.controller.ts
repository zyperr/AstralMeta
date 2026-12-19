import {Controller, Get, Param, Post, Query} from '@nestjs/common';
import {RelicService} from './relics.service.js';
import {AdminOnly} from '../auth/admin-only.decorator.js';
import {IdParamDto} from '../common/dto/id-param.dto.js';
import {RelicQueryDto} from './dto/relic-query.dto.js';
import {RelicSetParamDto} from './dto/relic-set-param.dto.js';


@Controller('relics')
    export class RelicController{
        constructor(private readonly relicService: RelicService){}


        @AdminOnly()
        @Post('sync')
        async syncData(){
            return this.relicService.syncRelicsFromApi();
        }


        @Get()
        async getAllRelics(@Query() { name }: RelicQueryDto){
            if(name){
                return this.relicService.getRelicByName(name);
            }
            return this.relicService.getAllRelics();
        }
        @Get('by-set/:setId')
        async getRelicBySet(@Param() { setId }: RelicSetParamDto){
            return this.relicService.getRelicBySet(setId);
        }
        @Get('by-id/:id')
        // El ValidationPipe global convierte 'id' a entero (IdParamDto) antes de llegar acá.
        async getRelicById(@Param() { id }: IdParamDto){
            return this.relicService.getRelicById(id);
        }
    }