import { Controller, Get, Post, Query } from '@nestjs/common';
import { AdminOrApiKey } from '../auth/admin-or-api-key.decorator.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { ExpQueryDto } from './dto/exp-query.dto.js';
import { ProgressionService } from './progression.service.js';
import { Public } from '../auth/public.decorator.js';

@Controller('progression')
export class ProgressionController {
  constructor(
    private readonly progressionService: ProgressionService,
    private readonly webCache: WebCacheService,
  ) {}

  @AdminOrApiKey()
  @Post('sync')
  async sync() {
    const result = await this.progressionService.syncFromDimbreath();
    await this.webCache.revalidate(['progression']);
    return result;
  }

  @Public()
  @Get('exp')
  getExp(@Query() { type }: ExpQueryDto) {
    return this.progressionService.getExp(type);
  }
}
