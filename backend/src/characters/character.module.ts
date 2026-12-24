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
import { CharacterRank } from '../entities/character-rank.entity.js';
import { Item } from '../entities/items.entity.js';
import { DimbreathModule } from '../dimbreath/dimbreath.module.js';
import { WebCacheModule } from '../webCache/web-cache.module.js';
import { SearchModule } from '../globalSearch/globalSearch.module.js';
import { BuildsModule } from '../builds/builds.module.js';
import { SummariesModule } from '../summaries/summaries.module.js';

@Module({
 imports: [

    TypeOrmModule.forFeature([
      Character, 
      CharacterPromotion, 
      CharacterSkill, 
      CharacterSkillTree,
      CharacterRank,
      PromotionMaterial,
      Item
    ]),
    SkillsModule,
    DimbreathModule,
    WebCacheModule,
    SearchModule,
    BuildsModule,
    SummariesModule,
  ],
  controllers: [CharacterController],
  providers: [CharacterService],
})
export class CharacterModule {}