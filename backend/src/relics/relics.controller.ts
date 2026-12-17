import {Controller, Get, Param, ParseIntPipe, Post, Query} from '@nestjs/common';
import {RelicService} from './relics.service.js';
import {AdminOnly} from '../auth/admin-only.decorator.js';


@Controller('relics')
    export class RelicController{
        constructor(private readonly relicService: RelicService){}


        @AdminOnly()
        @Post('sync')
        async syncData(){
            return this.relicService.syncRelicsFromApi();
        }


        @Get()
        async getAllRelics(@Query('name') name?: string){
            if(name){
                return this.relicService.getRelicByName(name);
            }
            return this.relicService.getAllRelics();
        }
        @Get('by-set/:setId')
        async getRelicBySet(@Param('setId') setId: number){
            return this.relicService.getRelicBySet(setId);
        }
        @Get('by-id/:id')
        //ParseIntPipe es usado para convertir el parámetro de ruta 'id' a un número entero antes de pasarlo al método getRelicById. Esto asegura que el valor recibido sea del tipo correcto y evita errores de tipo en tiempo de ejecución.
        async getRelicById(@Param('id', ParseIntPipe) id: number){
            return this.relicService.getRelicById(id);
        }
    }