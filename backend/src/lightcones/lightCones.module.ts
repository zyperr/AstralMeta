import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { LightConesService } from './lightCones.service.js';

import { LightConesController } from './lightCones.controller.js';

import { LightCone } from '../entities/lightCone.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([LightCone])],

  controllers: [LightConesController],
  providers: [LightConesService],
})
export class LightConesModule {}
