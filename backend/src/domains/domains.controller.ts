import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { AdminOrApiKey } from '../auth/admin-or-api-key.decorator.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { IdParamDto } from '../common/dto/id-param.dto.js';
import { DomainQueryDto } from './dto/domain-query.dto.js';
import { DomainsService } from './domains.service.js';
import { Public } from '../auth/public.decorator.js';

@Controller('domains')
export class DomainsController {
  constructor(
    private readonly domainsService: DomainsService,
    private readonly webCache: WebCacheService,
  ) {}

  @AdminOrApiKey()
  @Post('sync')
  async sync() {
    const result = await this.domainsService.syncFromDimbreath();
    await this.webCache.revalidate(['materials']);
    return result;
  }

  @Public()
  @Get()
  getDomains(@Query() { page, limit, type }: DomainQueryDto) {
    return this.domainsService.getDomains(page, limit, type);
  }

  @Public()
  @Get('item-sources')
  getItemSources() {
    return this.domainsService.getItemSources();
  }

  @Public()
  @Get(':id')
  getDomainById(@Param() { id }: IdParamDto) {
    return this.domainsService.getDomainById(id);
  }
}
