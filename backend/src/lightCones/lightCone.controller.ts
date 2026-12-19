import { Controller, Get, Post, Query, Param } from '@nestjs/common';

import { LightConesService } from './lightCone.service.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { AdminOnly } from '../auth/admin-only.decorator.js';
import { IdParamDto } from '../common/dto/id-param.dto.js';
import { LightConeQueryDto } from './dto/light-cone-query.dto.js';

@Controller('light-cones')
export class LightConesController {
  constructor(
    private readonly lightConesService: LightConesService,
    private readonly webCache: WebCacheService,
  ) {}

  @AdminOnly()
  @Post('sync')
  async syncLightCones() {
    const result = await this.lightConesService.syncLightConesData();
    await this.webCache.revalidate(['light-cones', 'search-index']);
    return result;
  }

  @Get('')
  async findAll(@Query() { page, limit, name, desc, path }: LightConeQueryDto) {
    return this.lightConesService.getLightCones(page,limit,name,desc,path);
  }

  @Get('by-id/:id')
  async getLightConeById(@Param() { id }: IdParamDto){
    return this.lightConesService.getLightConeById(id);
  }
}
