import { Body, Controller, Param, Put } from '@nestjs/common';
import { AdminOnly } from '../auth/admin-only.decorator.js';
import { IdParamDto } from '../common/dto/id-param.dto.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { ReplaceSummaryDto } from './dto/replace-summary.dto.js';
import { SummariesService } from './summaries.service.js';

@Controller('characters')
export class SummariesController {
  constructor(
    private readonly summariesService: SummariesService,
    private readonly webCache: WebCacheService,
  ) {}

  @AdminOnly()
  @Put(':id/summary')
  async replace(@Param() { id }: IdParamDto, @Body() dto: ReplaceSummaryDto) {
    const summary = await this.summariesService.replaceForCharacter(id, dto);
    await this.webCache.revalidate(['characters']);
    // Envuelto para que el cuerpo sea JSON válido también cuando queda en null.
    return { summary };
  }
}
