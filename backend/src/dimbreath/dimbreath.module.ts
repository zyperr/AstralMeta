import { Module } from '@nestjs/common';
import { DimbreathService } from './dimbreath.service.js';

@Module({
  providers: [DimbreathService],
  exports: [DimbreathService],
})
export class DimbreathModule {}
