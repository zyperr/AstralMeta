import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { join } from 'path'; // ← 1. Importa 'join' de Node.js
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { CharacterModule } from './characters/character.module.js';
import { Character } from './entities/character.entity.js';
import { ItemsModule } from './items/items.module.js';

import { RelicModule } from './relics/relics.module.js';
import { SearchModule } from './globalSearch/globalSearch.module.js';
import { LightConesModule } from './lightcones/lightCones.module.js';
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: join(process.cwd(), '.env'), // ← 2. Fuerza la ruta absoluta
    }),
    CharacterModule,
    RelicModule,
    ItemsModule,
    SearchModule,
    LightConesModule,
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