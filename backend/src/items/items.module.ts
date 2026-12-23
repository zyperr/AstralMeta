

import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ItemsService } from "./items.service.js";
import { ItemsController } from "./items.controller.js";
import { Item } from "../entities/items.entity.js";
import { PromotionMaterial } from "../entities/promotion-material.entity.js";
import { DomainItem } from "../domains/entities/domain-item.entity.js";
import { EnemyItem } from "../domains/entities/enemy-item.entity.js";
import { DomainStage } from "../domains/entities/domain-stage.entity.js";
import { DomainLocation } from "../domains/entities/domain-location.entity.js";
import { DomainEnemy } from "../domains/entities/domain-enemy.entity.js";
import { WebCacheModule } from "../webCache/web-cache.module.js";
import { SearchModule } from "../globalSearch/globalSearch.module.js";


@Module({
    imports: [TypeOrmModule.forFeature([Item, PromotionMaterial, DomainItem, EnemyItem, DomainStage, DomainLocation, DomainEnemy]), WebCacheModule, SearchModule],
    controllers: [ItemsController],
    providers: [ItemsService],
})


export class ItemsModule {}