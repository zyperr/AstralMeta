import { Module } from '@nestjs/common';
import { FandomWikiService } from './fandom-wiki.service.js';

@Module({
  providers: [FandomWikiService],
  exports: [FandomWikiService],
})
export class FandomWikiModule {}
