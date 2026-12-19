import { Controller, Get, Header, Query } from '@nestjs/common';
import { SearchQueryDto } from './dto/search-query.dto.js';
import { SearchService } from './globalSearch.service.js';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  // Se declara antes que `@Get()` para dejar clara la prioridad de rutas.
  @Get('index')
  @Header('Cache-Control', 'public, max-age=60')
  async getIndex() {
    return await this.searchService.getIndex();
  }

  @Get()
  async handleSearch(@Query() { q }: SearchQueryDto) {
    return await this.searchService.globalSearch(q ?? '');
  }
}
