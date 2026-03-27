import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CreateAccessKeyDto } from './dto/create-access-key.dto';
import { ListAccessKeysQueryDto } from './dto/list-access-keys-query.dto';
import { AccessKeysService } from './keys.service';

@Controller('keys')
export class AccessKeysController {
  constructor(private readonly accessKeysService: AccessKeysService) {}

  @Post()
  create(@Body() createAccessKeyDto: CreateAccessKeyDto) {
    return this.accessKeysService.create(createAccessKeyDto);
  }

  @Get()
  findAll(@Query() query: ListAccessKeysQueryDto) {
    return this.accessKeysService.findAll(query);
  }

  @Patch(':id/revoke')
  revoke(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.accessKeysService.revoke(id);
  }
}
