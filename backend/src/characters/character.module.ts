import {Module} from '@nestjs/common';
import {CharacterService} from './character.service.js';
import {CharacterController} from './character.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Character } from '../entities/character.entity.js';
import { CharacterPromotion } from '../entities/character-promotion.entity.js';
import { PromotionMaterial } from '../entities/promotion-material.entity.js';

@Module({
    imports: [TypeOrmModule.forFeature([Character, CharacterPromotion, PromotionMaterial])],
    controllers: [CharacterController],
    providers: [CharacterService],
})

export class CharacterModule {}