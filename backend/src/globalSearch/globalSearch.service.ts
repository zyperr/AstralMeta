
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, ILike } from "typeorm";

import { Relic } from "../entities/relics.entity.js";

import { Character } from "../entities/character.entity.js";


@Injectable()
export class SearchService{

    constructor(
    @InjectRepository(Relic) private relicRepo: Repository<Relic>,
    @InjectRepository(Character) private characterRepo: Repository<Character>
    // @InjectRepository()
    ){}
    async globalSearch(query: string){
        if(!query || query.length < 2){
            return{characters: [], lightCones:[], relics: []};
        }

     const searchPattern = `%${query}%`;



        const[relics, characters] = await Promise.all([

            this.relicRepo.find({
                where: {name: ILike(searchPattern)},
                take: 5,
                select: {
                    id:true,
                    name:true,
                    icon: true,
                    rarity: true,
                }
            }),

            this.characterRepo.find({
                where: {name: ILike(searchPattern)},
                take: 5,
                select: {
                    id:true,
                    name:true,
                    icon: true,
                    rarity: true,
                }
            })


        ]);


        return {
            relics,
            characters
        }
    };
}

