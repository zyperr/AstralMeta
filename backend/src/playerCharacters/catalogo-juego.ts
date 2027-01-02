import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { Character } from '../entities/character.entity.js';
import { CharacterSkillTree } from '../entities/chatacter_skill_tree.entity.js';
import { Relic } from '../entities/relics.entity.js';
import { LightCones } from '../lightCones/lightCone.entity.js';
import { RelicMainAffix } from '../relics/relic-main-affix.entity.js';
import { RelicSet } from '../relics/relic-set.entity.js';
import { RelicSubAffix } from '../relics/relic-sub-affix.entity.js';

export type CatalogoPersonaje = Pick<
  Character,
  | 'id'
  | 'name'
  | 'rarity'
  | 'path'
  | 'element'
  | 'icon'
  | 'preview'
  | 'portrait'
  | 'alt_icon'
  | 'alt_preview'
  | 'alt_portrait'
>;
export type CatalogoCono = Pick<
  LightCones,
  'id' | 'name' | 'rarity' | 'path' | 'icon' | 'preview' | 'portrait'
>;
export type CatalogoReliquia = Pick<
  Relic,
  | 'id'
  | 'setId'
  | 'name'
  | 'rarity'
  | 'type'
  | 'mainAffixId'
  | 'subAffixId'
  | 'maxLevel'
  | 'icon'
>;
export type CatalogoSet = Pick<RelicSet, 'id' | 'name' | 'icon' | 'is_planar'>;
export type CatalogoAfijo = Pick<
  RelicMainAffix,
  'group_id' | 'affix_id' | 'property' | 'name' | 'is_percent' | 'base' | 'step'
>;
/** Los substats suman `step_num`: cada mejora aporta de 0 a ese número de pasos. */
export type CatalogoSubAfijo = CatalogoAfijo & Pick<RelicSubAffix, 'step_num'>;
/**
 * Nodo del árbol de trazas con lo que hace falta para validarlo. `levels[n - 1]`
 * es el requisito del nivel n: `level` (nivel del personaje) o `promotion`
 * (ascensión); 0 significa que no pide nada.
 */
export interface CatalogoNodo {
  id: number;
  max_level: number;
  pre_points: number[];
  levels: { level: number; promotion: number }[];
}

/** Lo que el catálogo sabe de los ids pedidos. Lo que falta no está en los mapas (R18). */
export interface CatalogoDatos {
  personajes: Map<number, CatalogoPersonaje>;
  conos: Map<number, CatalogoCono>;
  reliquias: Map<number, CatalogoReliquia>;
  sets: Map<number, CatalogoSet>;
  /** Clave `grupo:afijo`. */
  principales: Map<string, CatalogoAfijo>;
  /** Clave `grupo:afijo`. */
  substats: Map<string, CatalogoSubAfijo>;
  /** Árbol de trazas por personaje; solo los pedidos en `IdsCatalogo.arboles`. */
  arboles: Map<number, CatalogoNodo[]>;
}

export interface IdsCatalogo {
  personajes: number[];
  conos: number[];
  reliquias: number[];
  /** Personajes de los que se necesita el árbol de trazas (solo para validar). */
  arboles?: number[];
}

export const claveAfijo = (grupo: number, afijo: number) => `${grupo}:${afijo}`;

/** Lectura del catálogo del juego. Es el token de inyección. */
export abstract class CatalogoJuego {
  abstract cargar(ids: IdsCatalogo): Promise<CatalogoDatos>;
}

const mapa = <T extends { id: number }>(filas: T[]) =>
  new Map(filas.map((f) => [f.id, f]));

@Injectable()
export class CatalogoJuegoTypeOrm extends CatalogoJuego {
  constructor(@InjectDataSource() private readonly db: DataSource) {
    super();
  }

  async cargar(ids: IdsCatalogo): Promise<CatalogoDatos> {
    const unicos = (lista: number[]) => [...new Set(lista)];
    const buscar = async <T extends object>(
      entidad: new () => T,
      clave: keyof T,
      valores: number[],
    ): Promise<T[]> =>
      valores.length === 0
        ? []
        : await this.db.getRepository(entidad).find({
            where: { [clave]: In(valores) } as never,
          });

    const [personajes, conos, reliquias] = await Promise.all([
      buscar(Character, 'id', unicos(ids.personajes)),
      buscar(LightCones, 'id', unicos(ids.conos)),
      buscar(Relic, 'id', unicos(ids.reliquias)),
    ]);
    const sets = unicos(reliquias.map((r) => r.setId));
    const principales = unicos(
      reliquias.flatMap((r) => (r.mainAffixId ? [r.mainAffixId] : [])),
    );
    const subs = unicos(
      reliquias.flatMap((r) => (r.subAffixId ? [r.subAffixId] : [])),
    );
    const [conjuntos, afijosPrincipales, afijosSub, arboles] =
      await Promise.all([
        buscar(RelicSet, 'id', sets),
        buscar(RelicMainAffix, 'group_id', principales),
        buscar(RelicSubAffix, 'group_id', subs),
        this.arboles(unicos(ids.arboles ?? [])),
      ]);
    const porClave = <T extends CatalogoAfijo>(filas: T[]) =>
      new Map(filas.map((f) => [claveAfijo(f.group_id, f.affix_id), f]));

    return {
      personajes: mapa(personajes),
      conos: mapa(conos),
      reliquias: mapa(reliquias),
      sets: mapa(conjuntos),
      principales: porClave(afijosPrincipales),
      substats: porClave(afijosSub),
      arboles,
    };
  }

  /** Consulta liviana: solo las columnas que valida `validarBuild`, sin textos ni materiales. */
  private async arboles(
    personajes: number[],
  ): Promise<Map<number, CatalogoNodo[]>> {
    const resultado = new Map<number, CatalogoNodo[]>();
    if (personajes.length === 0) return resultado;
    const filas: {
      id: number;
      character_id: number;
      max_level: number;
      pre_points: number[];
      levels: { level?: unknown; promotion?: unknown }[];
    }[] = await this.db
      .getRepository(CharacterSkillTree)
      .createQueryBuilder('n')
      .select('n.id', 'id')
      .addSelect('n.character_id', 'character_id')
      .addSelect('n.max_level', 'max_level')
      .addSelect('n.pre_points', 'pre_points')
      .addSelect('n.levels', 'levels')
      .where('n.character_id IN (:...personajes)', { personajes })
      .orderBy('n.id', 'ASC')
      .getRawMany();
    const numero = (valor: unknown) => (typeof valor === 'number' ? valor : 0);
    for (const fila of filas) {
      const nodos = resultado.get(fila.character_id) ?? [];
      nodos.push({
        id: fila.id,
        max_level: fila.max_level,
        pre_points: fila.pre_points,
        levels: fila.levels.map((l) => ({
          level: numero(l.level),
          promotion: numero(l.promotion),
        })),
      });
      resultado.set(fila.character_id, nodos);
    }
    return resultado;
  }
}
