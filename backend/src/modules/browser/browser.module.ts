import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Bucket } from '../../database/entities';
import { MinioModule } from '../minio/minio.module';
import { BrowserController } from './browser.controller';
import { BrowserService } from './browser.service';

@Module({
  imports: [ConfigModule, TypeOrmModule.forFeature([Bucket]), MinioModule],
  controllers: [BrowserController],
  providers: [BrowserService],
  exports: [BrowserService],
})
export class BrowserModule {}
