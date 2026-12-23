import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, In, Repository } from 'typeorm';
import { toStarRailResUrl } from '../common/star-rail-res.js';
import { containsPattern } from '../common/like.js';
import { Character } from '../entities/character.entity.js';
import { Item } from '../entities/items.entity.js';
import { PROGRESSION_SUBTYPES } from '../items/progression-subtypes.js';
import { LightCones } from '../lightCones/lightCone.entity.js';
import type {
  SearchIndexItem,
  SearchIndexResponse,
} from './globalSearch.interfaces.js';

/** Tiempo de vida del índice en memoria: 5 minutos. */
export const INDEX_TTL_MS = 5 * 60 * 1000;

const MIN_QUERY_LENGTH = 2;
const RESULTS_PER_TYPE = 5;

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);

  private cachedIndex: SearchIndexResponse | null = null;
  private cachedAt = 0;
  private pendingIndex: Promise<SearchIndexResponse> | null = null;

  constructor(
    @InjectRepository(Character)
    private readonly characterRepo: Repository<Character>,
    @InjectRepository(LightCones)
    private readonly lightConeRepo: Repository<LightCones>,
    @InjectRepository(Item)
    private readonly itemRepo: Repository<Item>,
  ) {}

  /**
   * Índice compacto de personajes, conos de luz y materiales de progresión
   * para filtrar en el cliente.
   *
   * Se cachea en memoria con un TTL de `INDEX_TTL_MS`. Además, los controllers
   * de sync de personajes, conos de luz e ítems llaman a `invalidateIndex()`
   * al terminar bien, antes de revalidar el tag `search-index` de la web. El
   * TTL queda como respaldo (p. ej. cambios hechos fuera de esos endpoints).
   */
  async getIndex(): Promise<SearchIndexResponse> {
    if (this.cachedIndex && Date.now() - this.cachedAt < INDEX_TTL_MS) {
      return this.cachedIndex;
    }

    // Si ya hay una consulta en curso, los pedidos simultáneos la comparten.
    if (this.pendingIndex) return this.pendingIndex;

    const pending = this.buildIndex()
      .then((index) => {
        this.cachedIndex = index;
        this.cachedAt = Date.now();
        return index;
      })
      .finally(() => {
        // Si falló, no queda nada cacheado: el próximo pedido reintenta.
        if (this.pendingIndex === pending) this.pendingIndex = null;
      });

    this.pendingIndex = pending;
    return pending;
  }

  /**
   * Descarta el índice cacheado; el próximo pedido lo vuelve a armar.
   * Lo llaman los controllers de sync de personajes, conos de luz e ítems.
   */
  invalidateIndex(): void {
    this.cachedIndex = null;
    this.cachedAt = 0;
    this.pendingIndex = null;
  }

  async globalSearch(query: string) {
    const term = query?.trim();
    if (!term || term.length < MIN_QUERY_LENGTH) {
      return { characters: [], lightCones: [], materials: [] };
    }

    // Búsqueda simple de respaldo (ILIKE, sensible a acentos). La búsqueda
    // insensible a acentos la hace la web en el cliente con el índice de
    // GET /search/index (`unaccent` está disponible desde la migración AddUnaccentExtension).
    // containsPattern escapa los comodines de ILIKE para que "%" o "_" se busquen literales.
    const nameMatch = ILike(containsPattern(term));

    const [characters, lightCones, materials] = await Promise.all([
      this.characterRepo.find({
        where: { name: nameMatch },
        take: RESULTS_PER_TYPE,
        select: {
          id: true,
          name: true,
          icon: true,
          rarity: true,
          path: true,
          element: true,
        },
      }),
      this.lightConeRepo.find({
        where: { name: nameMatch },
        take: RESULTS_PER_TYPE,
        select: {
          id: true,
          name: true,
          icon: true,
          rarity: true,
          path: true,
        },
      }),
      this.itemRepo.find({
        where: { name: nameMatch, subType: In([...PROGRESSION_SUBTYPES]) },
        take: RESULTS_PER_TYPE,
        select: {
          id: true,
          name: true,
          icon: true,
          rarity: true,
          subType: true,
        },
      }),
    ]);

    return {
      characters,
      lightCones,
      materials: materials.map((m) => ({
        ...m,
        icon: toStarRailResUrl(m.icon) ?? '',
      })),
    };
  }

  private async buildIndex(): Promise<SearchIndexResponse> {
    try {
      const [characters, lightCones, materials] = await Promise.all([
        this.characterRepo.find({
          select: {
            id: true,
            name: true,
            rarity: true,
            icon: true,
            path: true,
            element: true,
          },
          order: { id: 'ASC' },
        }),
        this.lightConeRepo.find({
          select: {
            id: true,
            name: true,
            rarity: true,
            icon: true,
            path: true,
          },
          order: { id: 'ASC' },
        }),
        this.itemRepo.find({
          where: { subType: In([...PROGRESSION_SUBTYPES]) },
          select: {
            id: true,
            name: true,
            rarity: true,
            icon: true,
            subType: true,
          },
          order: { id: 'ASC' },
        }),
      ]);

      const items: SearchIndexItem[] = [
        ...characters.map((c): SearchIndexItem => ({
          type: 'character',
          id: c.id,
          name: c.name,
          rarity: c.rarity,
          icon: c.icon,
          path: c.path,
          element: c.element,
        })),
        ...lightCones.map((lc): SearchIndexItem => ({
          type: 'lightCone',
          id: lc.id,
          name: lc.name,
          rarity: lc.rarity,
          icon: lc.icon,
          path: lc.path,
        })),
        ...materials.map((i): SearchIndexItem => ({
          type: 'material',
          id: i.id,
          name: i.name,
          rarity: i.rarity,
          icon: toStarRailResUrl(i.icon) ?? '',
          subType: i.subType ?? undefined,
        })),
      ];

      return { generatedAt: new Date().toISOString(), items };
    } catch (error) {
      this.logger.error('No se pudo armar el índice de búsqueda', error);
      throw error;
    }
  }
}
