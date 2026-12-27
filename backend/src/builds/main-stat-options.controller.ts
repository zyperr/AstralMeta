import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/public.decorator.js';
import { BuildsService } from './builds.service.js';

@Controller('builds')
export class MainStatOptionsController {
  constructor(private readonly buildsService: BuildsService) {}

  @Public()
  @Get('main-stat-options')
  getMainStatOptions() {
    return this.buildsService.getMainStatOptions();
  }
}
