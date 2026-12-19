import { Module } from '@nestjs/common';
import { EnemyImagesService } from './enemy-images.service.js';

@Module({
  providers: [EnemyImagesService],
  exports: [EnemyImagesService],
})
export class EnemyImagesModule {}
