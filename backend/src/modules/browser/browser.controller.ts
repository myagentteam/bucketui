import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { BrowserService } from './browser.service';
import { CreateFolderDto } from './dto/create-folder.dto';
import { DeleteObjectsDto } from './dto/delete-objects.dto';
import { GenerateDownloadUrlDto } from './dto/generate-download-url.dto';
import { GenerateUploadUrlDto } from './dto/generate-upload-url.dto';
import { ListObjectsQueryDto } from './dto/list-objects-query.dto';

@Controller('browser')
export class BrowserController {
  constructor(private readonly browserService: BrowserService) {}

  @Get(':bucketName')
  listObjects(
    @Param('bucketName') bucketName: string,
    @Query() query: ListObjectsQueryDto,
  ) {
    return this.browserService.listObjects(bucketName, query);
  }

  @Post(':bucketName/upload-url')
  generateUploadUrl(
    @Param('bucketName') bucketName: string,
    @Body() dto: GenerateUploadUrlDto,
  ) {
    return this.browserService.generateUploadUrl(bucketName, dto);
  }

  @Post(':bucketName/download-url')
  generateDownloadUrl(
    @Param('bucketName') bucketName: string,
    @Body() dto: GenerateDownloadUrlDto,
  ) {
    return this.browserService.generateDownloadUrl(bucketName, dto);
  }

  @Delete(':bucketName/objects')
  deleteObjects(
    @Param('bucketName') bucketName: string,
    @Body() dto: DeleteObjectsDto,
  ) {
    return this.browserService.deleteObjects(bucketName, dto);
  }

  @Put(':bucketName/folder')
  createFolder(
    @Param('bucketName') bucketName: string,
    @Body() dto: CreateFolderDto,
  ) {
    return this.browserService.createFolder(bucketName, dto);
  }
}
