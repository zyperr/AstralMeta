import { Body, Controller, Param, Put } from '@nestjs/common';
import { AdminOnly } from '../auth/admin-only.decorator.js';
import { IdParamDto } from '../common/dto/id-param.dto.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { BuildsService } from './builds.service.js';
import { ReplaceBuildsDto } from './dto/replace-builds.dto.js';

@Controller('characters')
export class BuildsController {
  constructor(
    private readonly buildsService: BuildsService,
    private readonly webCache: WebCacheService,
  ) {}

  @AdminOnly()
  @Put(':id/builds')
  async replace(@Param() { id }: IdParamDto, @Body() dto: ReplaceBuildsDto) {
    const result = await this.buildsService.replaceForCharacter(id, dto);
    await this.webCache.revalidate(['characters']);
    return result;
  }
}
