import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { Character } from '../entities/character.entity.js';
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
  | 'icon'
>;
export type CatalogoSet = Pick<RelicSet, 'id' | 'name' | 'icon' | 'is_planar'>;
export type CatalogoAfijo = Pick<
  RelicMainAffix,
  'group_id' | 'affix_id' | 'property' | 'name' | 'is_percent' | 'base' | 'step'
>;

/** Lo que el catálogo sabe de los ids pedidos. Lo que falta no está en los mapas (R18). */
export interface CatalogoDatos {
  personajes: Map<number, CatalogoPersonaje>;
  conos: Map<number, CatalogoCono>;
  reliquias: Map<number, CatalogoReliquia>;
  sets: Map<number, CatalogoSet>;
  /** Clave `grupo:afijo`. */
  principales: Map<string, CatalogoAfijo>;
  /** Clave `grupo:afijo`. */
  substats: Map<string, CatalogoAfijo>;
}

export interface IdsCatalogo {
  personajes: number[];
  conos: number[];
  reliquias: number[];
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
    const [conjuntos, afijosPrincipales, afijosSub] = await Promise.all([
      buscar(RelicSet, 'id', sets),
      buscar(RelicMainAffix, 'group_id', principales),
      buscar(RelicSubAffix, 'group_id', subs),
    ]);
    const porClave = (filas: CatalogoAfijo[]) =>
      new Map(filas.map((f) => [claveAfijo(f.group_id, f.affix_id), f]));

    return {
      personajes: mapa(personajes),
      conos: mapa(conos),
      reliquias: mapa(reliquias),
      sets: mapa(conjuntos),
      principales: porClave(afijosPrincipales),
      substats: porClave(afijosSub),
    };
  }
}
