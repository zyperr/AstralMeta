import {
  Controller,
  DefaultValuePipe,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { AdminOnly } from '../auth/admin-only.decorator.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { DomainsService } from './domains.service.js';

@Controller('domains')
export class DomainsController {
  constructor(
    private readonly domainsService: DomainsService,
    private readonly webCache: WebCacheService,
  ) {}

  @AdminOnly()
  @Post('sync')
  async sync() {
    const result = await this.domainsService.syncFromDimbreath();
    await this.webCache.revalidate(['materials']);
    return result;
  }

  @Get()
  getDomains(
    @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query('limit', new DefaultValuePipe(10), ParseIntPipe) limit: number,
    @Query('type') type?: string,
  ) {
    return this.domainsService.getDomains(page, limit, type);
  }

  @Get(':id')
  getDomainById(@Param('id', ParseIntPipe) id: number) {
    return this.domainsService.getDomainById(id);
  }
}
