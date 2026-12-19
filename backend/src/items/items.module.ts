

import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ItemsService } from "./items.service.js";
import { ItemsController } from "./items.controller.js";
import { Item } from "../entities/items.entity.js";
import { DomainItem } from "../domains/entities/domain-item.entity.js";
import { EnemyItem } from "../domains/entities/enemy-item.entity.js";
import { WebCacheModule } from "../webCache/web-cache.module.js";


@Module({
    imports: [TypeOrmModule.forFeature([Item, DomainItem, EnemyItem]), WebCacheModule],
    controllers: [ItemsController],
    providers: [ItemsService],
})


export class ItemsModule {}