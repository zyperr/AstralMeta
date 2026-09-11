import {
  Controller,
  Get,
  Post,
  Put,
  Param,
  Query,
  ParseIntPipe,
  DefaultValuePipe,
} from '@nestjs/common';

import { LightConesService } from './lightCones.service.js';

@Controller('lightCones')
export class LightConesController {
  constructor(private readonly lightsCones: LightConesService) {}

  @Post('sync')
  async syncData() {
    return this.lightsCones.syncLightConesData();
  }

  @Get()
  async getLightCones(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('name') name?: string,
    @Query('desc') desc?: string,
  ) {

    return this.lightsCones.getLightCones(page,limit,name,desc);
  }


  @Get('path/:pathName')
  async getByPath(@Param('pathName') pathName: string) {
    return await this.lightsCones.getCompatibleConesForCharacters(pathName);
  }
}
