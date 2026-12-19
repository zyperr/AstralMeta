import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { CharacterModule } from './characters/character.module.js';
import { ItemsModule } from './items/items.module.js';

import { RelicModule } from './relics/relics.module.js';
import { SearchModule } from './globalSearch/globalSearch.module.js';
import { LightConesModule } from './lightCones/lightCone.module.js';
import { ProgressionModule } from './progression/progression.module.js';
import { DomainsModule } from './domains/domains.module.js';
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Un solo .env en la raíz del monorepo (lo comparte con docker-compose).
      // pnpm corre el backend con cwd = backend/, por eso '..'. Si una variable está en
      // los dos archivos, gana el primero; backend/.env queda solo como respaldo opcional.
      envFilePath: [join(process.cwd(), '..', '.env'), join(process.cwd(), '.env')],
    }),
    CharacterModule,
    RelicModule,
    ItemsModule,
    SearchModule,
    LightConesModule,
    ProgressionModule,
    DomainsModule,
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => {
        console.log('--- DIAGNÓSTICO DE ENTORNO ---');
        console.log('1. Ruta exacta donde NestJS busca:', process.cwd());
        console.log('2. ¿Node ve el archivo?:', process.env.DB_USER);
        console.log('3. ¿ConfigService lo ve?:', configService.get<string>('DB_USER'));
      
        return {
          type: 'postgres',
          host: configService.get<string>('DB_HOST'),
          port: configService.get<number>('DB_PORT'),
          username: configService.get<string>('DB_USER'),
          password: configService.get<string>('DB_PASSWORD'), 
          database: configService.get<string>('DB_NAME'),
          autoLoadEntities: true, 
          synchronize: true, 
        }
      },
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}