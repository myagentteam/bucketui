import { Module } from '@nestjs/common';
import { MinioAdminService } from './minio-admin.service';

@Module({
  providers: [MinioAdminService],
  exports: [MinioAdminService],
})
export class MinioAdminModule {}
