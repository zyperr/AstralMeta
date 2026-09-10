import { Module } from '@nestjs/common';
import { SkillService } from '../services/skills.service.js'; 
import { SkillTreeService } from '../services/skillTrees.service.js';

@Module({
  providers: [SkillService, SkillTreeService],
  exports: [SkillService, SkillTreeService], // Clave para que CharacterService los pueda inyectar
})
export class SkillsModule {}