import {
  Controller,
  DefaultValuePipe,
  Get,
  ParseIntPipe,
  Post,
  Query,
} from '@nestjs/common';
import { AdminOnly } from '../auth/admin-only.decorator.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { ProgressionService } from './progression.service.js';

@Controller('progression')
export class ProgressionController {
  constructor(
    private readonly progressionService: ProgressionService,
    private readonly webCache: WebCacheService,
  ) {}

  @AdminOnly()
  @Post('sync')
  async sync() {
    const result = await this.progressionService.syncFromDimbreath();
    await this.webCache.revalidate(['progression']);
    return result;
  }

  @Get('exp')
  getExp(@Query('type', new DefaultValuePipe(1), ParseIntPipe) type: number) {
    return this.progressionService.getExp(type);
  }
}
