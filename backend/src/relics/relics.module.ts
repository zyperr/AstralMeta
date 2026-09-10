

import { Module } from '@nestjs/common';
import { RelicService } from './relics.service.js';
import { RelicController } from './relics.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Relic } from '../entities/relics.entity.js';


@Module({
    imports: [TypeOrmModule.forFeature([Relic])],
    controllers: [RelicController],
    providers: [RelicService],
})

export class RelicModule {}