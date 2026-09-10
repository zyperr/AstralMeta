import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Delete,
  Put,
} from '@nestjs/common';
import { ItemsService } from './items.service.js';

@Controller('items')
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Post('sync')
  async syncData() {
    return this.itemsService.syncItemsFromApi();
  }

  @Get()
  async getAllItems(){
    return this.itemsService.getAllItems();
  }
}
