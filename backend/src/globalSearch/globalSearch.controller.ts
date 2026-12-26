import { Controller, Get, Header, Query } from '@nestjs/common';
import { SearchQueryDto } from './dto/search-query.dto.js';
import { SearchService } from './globalSearch.service.js';
import { Public } from '../auth/public.decorator.js';

@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  // Se declara antes que `@Get()` para dejar clara la prioridad de rutas.
  @Public()
  @Get('index')
  @Header('Cache-Control', 'public, max-age=60')
  async getIndex() {
    return await this.searchService.getIndex();
  }

  @Public()
  @Get()
  async handleSearch(@Query() { q }: SearchQueryDto) {
    return await this.searchService.globalSearch(q ?? '');
  }
}
