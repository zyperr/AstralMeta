import {Module} from '@nestjs/common';
import {CharacterService} from './character.service.js';
import {CharacterController} from './character.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Character } from '../entities/character.entity.js';
import { CharacterPromotion } from '../entities/character-promotion.entity.js';
import { PromotionMaterial  } from '../entities/promotion-material.entity.js';
import { SkillsModule } from '../skills/modules/skills.module.js';
import { CharacterSkill } from '../entities/character_skills.entities.js';
import { CharacterSkillTree } from '../entities/chatacter_skill_tree.entity.js';
import { DimbreathModule } from '../dimbreath/dimbreath.module.js';

@Module({
 imports: [

    TypeOrmModule.forFeature([
      Character, 
      CharacterPromotion, 
      CharacterSkill, 
      CharacterSkillTree,
      PromotionMaterial
    ]),
    SkillsModule,
    DimbreathModule,
  ],
  controllers: [CharacterController],
  providers: [CharacterService],
})
export class CharacterModule {}