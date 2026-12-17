import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Put,
  ParseIntPipe,
  DefaultValuePipe,
  Query,
} from '@nestjs/common';
import { ItemsService } from './items.service.js';
import { AdminOnly } from '../auth/admin-only.decorator.js';

@Controller('items')
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @AdminOnly()
  @Post('sync')
  async syncData() {
    return this.itemsService.syncItemsFromApi();
  }

  @Get()
  async getAllItems(  @Query('page', new DefaultValuePipe(1), ParseIntPipe) page: number,
        @Query('limit' , new DefaultValuePipe(10), ParseIntPipe)limit: number,
        @Query('name') name?: string,
        @Query('type') type?: string,){
    return this.itemsService.getAllItems(page,limit,name,type);
  }
}
