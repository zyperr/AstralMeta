import { Controller, Get, Post, Query, Param } from '@nestjs/common';

import { LightConesService } from './lightCone.service.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { AdminOrApiKey } from '../auth/admin-or-api-key.decorator.js';
import { IdParamDto } from '../common/dto/id-param.dto.js';
import { LightConeQueryDto } from './dto/light-cone-query.dto.js';
import { SearchService } from '../globalSearch/globalSearch.service.js';
import { Public } from '../auth/public.decorator.js';

@Controller('light-cones')
export class LightConesController {
  constructor(
    private readonly lightConesService: LightConesService,
    private readonly webCache: WebCacheService,
    private readonly searchService: SearchService,
  ) {}

  @AdminOrApiKey()
  @Post('sync')
  async syncLightCones() {
    const result = await this.lightConesService.syncLightConesData();
    // Primero se descarta el índice del buscador y después se avisa a la web,
    // para que al volver a pedirlo reciba el índice nuevo.
    this.searchService.invalidateIndex();
    await this.webCache.revalidate(['light-cones', 'search-index']);
    return result;
  }

  @Public()
  @Get('')
  async findAll(@Query() { page, limit, name, desc, path }: LightConeQueryDto) {
    return this.lightConesService.getLightCones(page,limit,name,desc,path);
  }

  @Public()
  @Get('by-id/:id')
  async getLightConeById(@Param() { id }: IdParamDto){
    return this.lightConesService.getLightConeById(id);
  }
}
