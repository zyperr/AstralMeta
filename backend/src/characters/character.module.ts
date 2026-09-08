import {Module} from '@nestjs/common';
import {CharacterService} from './character.service.js';
import {CharacterController} from './character.controller.js';

@Module({
    controllers: [CharacterController],
    providers: [CharacterService],
})

export class CharacterModule {}