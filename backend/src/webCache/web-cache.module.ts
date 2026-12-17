import { Module } from '@nestjs/common';
import { WebCacheService } from './web-cache.service.js';

@Module({
  providers: [WebCacheService],
  exports: [WebCacheService],
})
export class WebCacheModule {}
