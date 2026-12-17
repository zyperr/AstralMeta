import {
  Controller,
  Get,
  Post,
  Query,
  Param,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';

import { LightConesService } from './lightCone.service.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { AdminOnly } from '../auth/admin-only.decorator.js';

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
  async findAll(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page:number,
    @Query('limit', new DefaultValuePipe(10),ParseIntPipe) limit:number,
    @Query('name') name?: string,
    @Query('desc') desc?: string,
    @Query('path') path?: string,
  ) {


    return this.lightConesService.getLightCones(page,limit,name,desc,path);
  }

  @Get('by-id/:id')
  async getLightConeById(@Param('id', ParseIntPipe) id:number){
    return this.lightConesService.getLightConeById(id);
  }
}
