import { Controller, Get, Post, Param, Query } from '@nestjs/common';
import { ItemsService } from './items.service.js';
import { AdminOrApiKey } from '../auth/admin-or-api-key.decorator.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { IdParamDto } from '../common/dto/id-param.dto.js';
import { ItemsQueryDto } from './dto/items-query.dto.js';
import { MaterialsQueryDto } from './dto/materials-query.dto.js';
import { SearchService } from '../globalSearch/globalSearch.service.js';
import { Public } from '../auth/public.decorator.js';

@Controller('items')
export class ItemsController {
  constructor(
    private readonly itemsService: ItemsService,
    private readonly webCache: WebCacheService,
    private readonly searchService: SearchService,
  ) {}

  @AdminOrApiKey()
  @Post('sync')
  async syncData() {
    const result = await this.itemsService.syncItemsFromApi();
    // Primero se descarta el índice del buscador y después se avisa a la web,
    // para que al volver a pedirlo reciba el índice nuevo.
    this.searchService.invalidateIndex();
    await this.webCache.revalidate(['materials', 'search-index']);
    return result;
  }

  @Public()
  @Get()
  async getAllItems(@Query() { page, limit, name, type }: ItemsQueryDto) {
    return this.itemsService.getAllItems(page,limit,name,type);
  }

  @Public()
  @Get('materials')
  async getMaterials(
    @Query() { page, limit, subType, rarity, name }: MaterialsQueryDto,
  ) {
    return this.itemsService.getMaterials(page, limit, subType, rarity, name);
  }

  @Public()
  @Get(':id')
  async getItemById(@Param() { id }: IdParamDto) {
    return this.itemsService.getItemById(id);
  }
}
