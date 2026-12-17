import { Controller, Get, Post, Body, Param, Query, ParseIntPipe,DefaultValuePipe } from '@nestjs/common';
import { CharacterService } from './character.service.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { AdminOnly } from '../auth/admin-only.decorator.js';


@Controller('characters')
export class CharacterController {
  constructor(
    private readonly characterService: CharacterService,
    private readonly webCache: WebCacheService,
  ) {}

  @AdminOnly()
  @Post('sync')
  async syncData() {
    const result = await this.characterService.syncCharactersFromApi();
    await this.webCache.revalidate(['characters', 'search-index']);
    return result;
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
  @Get(":id")
  async getById(@Param("id",ParseIntPipe) id : number){
    return this.characterService.getById(id);
  }
}
