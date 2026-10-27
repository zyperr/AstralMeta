

import { Controller, Get, Post, Query} from '@nestjs/common';

import { SearchService } from './globalSearch.service.js';


@Controller('search')
export class  SearchController{

    constructor(private readonly searchService: SearchService){}


    @Get()
    async handleSearch(@Query('q')q: string){

        return await this.searchService.globalSearch(q);
    }
}