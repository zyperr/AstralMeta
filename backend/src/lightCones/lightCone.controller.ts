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

@Controller('light-cones')
export class LightConesController {
  constructor(private readonly lightConesService: LightConesService) {}

  @Post('sync')
  async syncLightCones() {
    return await this.lightConesService.syncLightConesData();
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
