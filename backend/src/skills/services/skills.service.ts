import { Injectable, Logger } from '@nestjs/common';

@Injectable()
export class SkillService {
  private readonly logger = new Logger(SkillService.name);
  private readonly SKILLS_URL = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/character_skills.json';

  async fetchExternalSkills(): Promise<any> {
    try {
      const response = await fetch(this.SKILLS_URL);
      if (!response.ok) throw new Error('Error al descargar skills');
      return await response.json();
    } catch (error:any) {
      this.logger.error(`Fallo al obtener habilidades: ${error.message}`);
      throw error;
    }
  }
}