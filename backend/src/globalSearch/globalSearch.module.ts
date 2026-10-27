import { Module } from "@nestjs/common";

import { TypeOrmModule } from "@nestjs/typeorm";
import { SearchService } from "./globalSearch.service.js";
import { SearchController } from "./globalSearch.controller.js";
import { Relic } from "../entities/relics.entity.js";
import { Character } from "../entities/character.entity.js";


@Module({
    imports: [TypeOrmModule.forFeature([Relic, Character])],
    controllers: [SearchController],
    providers: [SearchService]
})


export class SearchModule{}