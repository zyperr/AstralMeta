import { Controller, Get, Param, Post } from '@nestjs/common';
import { AdminOrApiKey } from '../auth/admin-or-api-key.decorator.js';
import { Public } from '../auth/public.decorator.js';
import { IdParamDto } from '../common/dto/id-param.dto.js';
import { WebCacheService } from '../webCache/web-cache.service.js';
import { TeamStatsService } from './team-stats.service.js';

@Controller('team-stats')
export class TeamStatsController {
  constructor(
    private readonly teamStatsService: TeamStatsService,
    private readonly webCache: WebCacheService,
  ) {}

  @AdminOrApiKey()
  @Post('sync')
  async sync() {
    const result = await this.teamStatsService.sync();
    await this.webCache.revalidate(['team-stats']);
    return result;
  }
}

@Controller('characters')
export class CharacterTeamsController {
  constructor(private readonly teamStatsService: TeamStatsService) {}

  @Public()
  @Get(':id/teams')
  getTeams(@Param() { id }: IdParamDto) {
    return this.teamStatsService.getForCharacter(id);
  }
}
