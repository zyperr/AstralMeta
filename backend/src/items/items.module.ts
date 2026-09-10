

import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ItemsService } from "./items.service.js";
import { ItemsController } from "./items.controller.js";
import { Item } from "../entities/items.entity.js";


@Module({
    imports: [TypeOrmModule.forFeature([Item])],
    controllers: [ItemsController],
    providers: [ItemsService],
})


export class ItemsModule {}