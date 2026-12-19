import { Controller, Get, Post, Param, Query } from '@nestjs/common';
import { ItemsService } from './items.service.js';
import { AdminOnly } from '../auth/admin-only.decorator.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { IdParamDto } from '../common/dto/id-param.dto.js';
import { ItemsQueryDto } from './dto/items-query.dto.js';
import { MaterialsQueryDto } from './dto/materials-query.dto.js';

@Controller('items')
export class ItemsController {
  constructor(
    private readonly itemsService: ItemsService,
    private readonly webCache: WebCacheService,
  ) {}

  @AdminOnly()
  @Post('sync')
  async syncData() {
    const result = await this.itemsService.syncItemsFromApi();
    await this.webCache.revalidate(['materials']);
    return result;
  }

  @Get()
  async getAllItems(@Query() { page, limit, name, type }: ItemsQueryDto) {
    return this.itemsService.getAllItems(page,limit,name,type);
  }

  @Get('materials')
  async getMaterials(
    @Query() { page, limit, subType, rarity, name }: MaterialsQueryDto,
  ) {
    return this.itemsService.getMaterials(page, limit, subType, rarity, name);
  }

  @Get(':id')
  async getItemById(@Param() { id }: IdParamDto) {
    return this.itemsService.getItemById(id);
  }
}
