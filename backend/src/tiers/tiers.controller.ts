import { Body, Controller, Get, Param, Put, Query } from '@nestjs/common';
import { AdminOnly } from '../auth/admin-only.decorator.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { ReplaceTiersDto } from './dto/replace-tiers.dto.js';
import { TierModeParamDto } from './dto/tier-mode-param.dto.js';
import { TierQueryDto } from './dto/tier-query.dto.js';
import { TiersService } from './tiers.service.js';
import { Public } from '../auth/public.decorator.js';

@Controller('tiers')
export class TiersController {
  constructor(
    private readonly tiersService: TiersService,
    private readonly webCache: WebCacheService,
  ) {}

  @Public()
  @Get()
  findAll(@Query() { mode }: TierQueryDto) {
    return this.tiersService.getTiers(mode);
  }

  @AdminOnly()
  @Put(':mode')
  async replace(
    @Param() { mode }: TierModeParamDto,
    @Body() dto: ReplaceTiersDto,
  ) {
    const result = await this.tiersService.replaceMode(mode, dto);
    await this.webCache.revalidate(['tiers']);
    return result;
  }
}
