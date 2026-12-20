import { apiGet } from "../../../core/utils/api";
import { CACHE_TAGS } from "../../../core/utils/cache-tags";
import { getExpTable } from "../../../core/services/progression.service";
import type { CharacterMaterialCosts } from "../../../core/utils/character-materials";
import type {
  CalculatorCharacter,
  ItemDomainSource,
  ItemSourcesApi,
  PaginatedCalculatorCharactersApi,
} from "../interfaces/calculator.interface";
import { toCalculatorCharacter, toItemDomainMap } from "../utils/calculator.adapter";

export interface CalculatorCatalog {
  characters: CalculatorCharacter[];
  expTable: Awaited<ReturnType<typeof getExpTable>>;
  itemSources: Record<number, ItemDomainSource[]>;
}

/**
 * Carga inicial en el servidor para la calculadora: lista de personajes, tabla de EXP
 * y mapa de ítem -> dominios (para agrupar y exportar por dominio).
 */
export async function getCalculatorCatalog(): Promise<CalculatorCatalog> {
  const [charactersRes, expTable, itemSourcesRes] = await Promise.all([
    apiGet<PaginatedCalculatorCharactersApi>(
      "characters?limit=500",
      CACHE_TAGS.characters,
      "Error al pedir los personajes para la calculadora",
    ),
    getExpTable().catch(() => null),
    apiGet<ItemSourcesApi>(
      "domains/item-sources",
      CACHE_TAGS.materials,
      "Error al pedir las fuentes de dominios",
    ).catch(() => null),
  ]);

  const characters = charactersRes.data
    .map(toCalculatorCharacter)
    .filter((c): c is CalculatorCharacter => c !== null)
    .sort((a, b) => b.rarity - a.rarity || a.name.localeCompare(b.name, "es"));

  return {
    characters,
    expTable,
    itemSources: toItemDomainMap(itemSourcesRes),
  };
}

/**
 * Pide los costos de materiales de un personaje desde el navegador al Route Handler interno.
 */
export async function fetchCharacterMaterialCosts(
  characterId: number,
  signal?: AbortSignal,
): Promise<CharacterMaterialCosts> {
  const res = await fetch(`/api/calculator/character/${characterId}`, { signal });
  if (!res.ok) {
    throw new Error(`No se pudieron cargar los materiales del personaje (${res.status})`);
  }
  const data = (await res.json()) as { costs: CharacterMaterialCosts };
  return data.costs;
}
