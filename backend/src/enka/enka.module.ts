import { Module } from '@nestjs/common';
import { EnkaClient } from './enka.client.js';

/** Cliente de Enka.Network (US-16). Lo usan los módulos que vinculan y sincronizan. */
@Module({
  providers: [EnkaClient],
  exports: [EnkaClient],
})
export class EnkaModule {}
