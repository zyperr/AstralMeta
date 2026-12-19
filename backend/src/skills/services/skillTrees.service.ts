import { Injectable, Logger } from '@nestjs/common';
import type { ApiSkillTree } from '../../interfaces/api_interfaces/star-rail-api.interfaces.js';

@Injectable()
export class SkillTreeService {
  private readonly logger = new Logger(SkillTreeService.name);
  private readonly TREES_URL = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/character_skill_trees.json';

  async fetchExternalTrees(): Promise<Record<string, ApiSkillTree>> {
    try {
      const response = await fetch(this.TREES_URL);
      if (!response.ok) throw new Error('Error al descargar skill trees');
      return await response.json();
    } catch (error) {
      this.logger.error(`Fallo al obtener árbol de habilidades: ${error instanceof Error ? error.message : String(error)}`);
      throw error;
    }
  }
}