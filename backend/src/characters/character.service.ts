import {Injectable, Logger, HttpException, HttpStatus} from '@nestjs/common';


@Injectable()
export class CharacterService{
    private readonly logger = new Logger(CharacterService.name);

    private readonly STAR_RAIL_RES_URL = 'https://raw.githubusercontent.com/Mar-7th/StarRailRes/master/index_new/es/characters.json';


    async syncCharactersFromApi(){
        try{
            this.logger.log('Conectando a la API de Star Rail para sincronizar personajes...');

            const response = await fetch(this.STAR_RAIL_RES_URL);

            if(!response.ok){
                throw new HttpException('Error al obtener los datos de la API de Star Rail', HttpStatus.BAD_GATEWAY);
            }

            const rawData = await response.json();

            this.logger.log('datos de la api', rawData);
            const parsedCharacters = [];

            //por cada personaje en rawData los iteramos y le damos formato a los datos que necesitamos

            for(const key in rawData){
                const char = rawData[key];
                parsedCharacters.push({
                    id: char.id,
                    name: char.name,
                    rarity: char.rarity,
                    path: char.path,
                    element: char.element,
                })
            }

            this.logger.log(`Se procesaron ${parsedCharacters.length} personajes exitosamente.`);

            return{
                message: "Sincronnnizacion exitosa",
                total: parsedCharacters.length,
                sample: parsedCharacters.slice(0, 5), // Retorna solo los primeros 5 personajes como muestra
            }
        }catch(error){
            this.logger.error('Error al sincronizar personajes desde la API de Star Rail', error);
            throw new HttpException('Error al sincronizar personajes desde la API de Star Rail', HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }
}