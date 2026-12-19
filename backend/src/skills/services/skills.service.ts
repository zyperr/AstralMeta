import { Injectable, Logger } from '@nestjs/common';
import type { ApiSkill } from '../../interfaces/api_interfaces/star-rail-api.interfaces.js';

@Injectable()
export class SkillService {
  private readonly logger = new Logger(SkillService.name);
  private readonly SKILLS_URL = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/character_skills.json';

  async fetchExternalSkills(): Promise<Record<string, ApiSkill>> {
    try {
      const response = await fetch(this.SKILLS_URL);
      if (!response.ok) throw new Error('Error al descargar skills');
      return await response.json();
    } catch (error) {
      this.logger.error(`Fallo al obtener habilidades: ${error instanceof Error ? error.message : String(error)}`);
      throw error;
    }
  }
}