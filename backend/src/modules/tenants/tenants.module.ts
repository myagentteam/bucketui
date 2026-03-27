import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AccessKey,
  Bucket,
  PolicyTemplate,
  System,
  Tenant,
  User,
} from '../../database/entities';
import { MinioModule } from '../minio/minio.module';
import { TenantsController } from './tenants.controller';
import { TenantsService } from './tenants.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Tenant,
      System,
      Bucket,
      AccessKey,
      PolicyTemplate,
      User,
    ]),
    MinioModule,
  ],
  controllers: [TenantsController],
  providers: [TenantsService],
  exports: [TenantsService],
})
export class TenantsModule {}
