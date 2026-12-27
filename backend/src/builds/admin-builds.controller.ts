import { Controller, Get, Param } from '@nestjs/common';
import { AdminOnly } from '../auth/admin-only.decorator.js';
import { IdParamDto } from '../common/dto/id-param.dto.js';
import { BuildsService } from './builds.service.js';

/** Lectura propia del panel: la build y los datos guardados que la lectura pública omite (R21). */
@Controller('admin/characters')
export class AdminBuildsController {
  constructor(private readonly buildsService: BuildsService) {}

  @AdminOnly()
  @Get(':id/builds')
  getForAdmin(@Param() { id }: IdParamDto) {
    return this.buildsService.getForAdmin(id);
  }
}
