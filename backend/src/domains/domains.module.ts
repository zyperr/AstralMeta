import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DimbreathModule } from '../dimbreath/dimbreath.module.js';
import { Item } from '../entities/items.entity.js';
import { WebCacheModule } from '../webCache/web-cache.module.js';
import { DomainsController } from './domains.controller.js';
import { DomainsService } from './domains.service.js';
import { DomainEnemy } from './entities/domain-enemy.entity.js';
import { DomainItem } from './entities/domain-item.entity.js';
import { Domain } from './entities/domain.entity.js';
import { EnemyItem } from './entities/enemy-item.entity.js';
import { Enemy } from './entities/enemy.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Domain,
      DomainItem,
      Enemy,
      EnemyItem,
      DomainEnemy,
      Item,
    ]),
    DimbreathModule,
    WebCacheModule,
  ],
  controllers: [DomainsController],
  providers: [DomainsService],
  exports: [DomainsService],
})
export class DomainsModule {}
