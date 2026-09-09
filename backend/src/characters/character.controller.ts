import { Controller, Get, Post, Body, Param, Query, ParseIntPipe,DefaultValuePipe } from '@nestjs/common';
import { CharacterService } from './character.service.js';


@Controller('characters')
export class CharacterController {
  constructor(private readonly characterService: CharacterService) {}

  @Post('sync')
  async syncData() {
    return this.characterService.syncCharactersFromApi();
  }

  @Get()
  async getAll(
    @Query("limit", new DefaultValuePipe(10), ParseIntPipe) limit:number,
    @Query("page", new DefaultValuePipe(1), ParseIntPipe) page:number,
    @Query('name') name?: string,
    @Query('element') element?: string,
    @Query('path') path?: string,
  ){
    return this.characterService.getFilteredAndPaginated(page,limit,name,element,path);
  }
  @Get("by-id/:id")
  async getById(@Param("id",ParseIntPipe) id : number){
    return this.characterService.getById(id);
  }
}
