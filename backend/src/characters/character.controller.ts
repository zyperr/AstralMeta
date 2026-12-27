import { Controller, Get, Post, Param, Query } from '@nestjs/common';
import { CharacterService } from './character.service.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { AdminOrApiKey } from '../auth/admin-or-api-key.decorator.js';
import { IdParamDto } from '../common/dto/id-param.dto.js';
import { CharacterQueryDto } from './dto/character-query.dto.js';
import { SearchService } from '../globalSearch/globalSearch.service.js';
import { Public } from '../auth/public.decorator.js';


@Controller('characters')
export class CharacterController {
  constructor(
    private readonly characterService: CharacterService,
    private readonly webCache: WebCacheService,
    private readonly searchService: SearchService,
  ) {}

  @AdminOrApiKey()
  @Post('sync')
  async syncData() {
    const result = await this.characterService.syncCharactersFromApi();
    // Primero se descarta el índice del buscador y después se avisa a la web,
    // para que al volver a pedirlo reciba el índice nuevo.
    this.searchService.invalidateIndex();
    await this.webCache.revalidate(['characters', 'search-index', 'tiers']);
    return result;
  }

  @Public()
  @Get()
  async getAll(
    @Query() { page, limit, name, element, path }: CharacterQueryDto,
  ){
    return this.characterService.getFilteredAndPaginated(page,limit,name,element,path);
  }
  @Public()
  @Get(":id")
  async getById(@Param() { id }: IdParamDto){
    return this.characterService.getById(id);
  }
}
