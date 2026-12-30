

import { Module } from '@nestjs/common';
import { RelicService } from './relics.service.js';
import { RelicController } from './relics.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Relic } from '../entities/relics.entity.js';
import { RelicSet } from './relic-set.entity.js';
import { RelicMainAffix } from './relic-main-affix.entity.js';
import { RelicSubAffix } from './relic-sub-affix.entity.js';
import { WebCacheModule } from '../webCache/web-cache.module.js';


@Module({
    imports: [TypeOrmModule.forFeature([Relic, RelicSet, RelicMainAffix, RelicSubAffix]), WebCacheModule],
    controllers: [RelicController],
    providers: [RelicService],
})

export class RelicModule {}