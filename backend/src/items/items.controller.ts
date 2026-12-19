import {
  Controller,
  Get,
  Post,
  Param,
  ParseIntPipe,
  DefaultValuePipe,
  Query,
} from '@nestjs/common';
import { ItemsService } from './items.service.js';
import { AdminOnly } from '../auth/admin-only.decorator.js';
import { WebCacheService } from '../webCache/web-cache.service.js';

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
  async getAllItems(  @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
        @Query('limit' , new DefaultValuePipe(10), ParseIntPipe)limit: number,
        @Query('name') name?: string,
        @Query('type') type?: string,){
    return this.itemsService.getAllItems(page,limit,name,type);
  }

  @Get('materials')
  async getMaterials(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('subType') subType?: string,
    @Query('rarity', new ParseIntPipe({ optional: true })) rarity?: number,
    @Query('name') name?: string,
  ) {
    return this.itemsService.getMaterials(page, limit, subType, rarity, name);
  }

  @Get(':id')
  async getItemById(@Param('id', ParseIntPipe) id: number) {
    return this.itemsService.getItemById(id);
  }
}
