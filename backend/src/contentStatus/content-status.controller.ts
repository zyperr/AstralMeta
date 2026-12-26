import { Controller, Get } from '@nestjs/common';
import { AdminOnly } from '../auth/admin-only.decorator.js';
import { ContentStatusService } from './content-status.service.js';

@Controller('admin')
export class ContentStatusController {
  constructor(private readonly contentStatusService: ContentStatusService) {}

  @AdminOnly()
  @Get('content-status')
  getStatus() {
    return this.contentStatusService.getStatus();
  }
}
