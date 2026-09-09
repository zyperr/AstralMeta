import {Controller, Get, Param, Post} from '@nestjs/common';
import {RelicService} from './relics.service.js';


@Controller('relics')
    export class RelicController{
        constructor(private readonly relicService: RelicService){}


        @Post('sync')
        async syncData(){
            return this.relicService.syncRelicsFromApi();
        }


        @Get('all')
        async getAllRelics(){
            return this.relicService.getAllRelics();

        }
        @Get('by-set/:setId')
        async getRelicBySet(@Param('setId') setId: number){
            return this.relicService.getRelicBySet(setId);
        }
        @Get('by-id/:id')
        async getRelicById(@Param('id') id: number){
            return this.relicService.getRelicById(id);
        }
    }