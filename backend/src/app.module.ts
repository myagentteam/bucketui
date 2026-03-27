import { Module } from '@nestjs/common';
import { MinioAdminModule } from './modules/minio/minio-admin.module';

@Module({
  imports: [MinioAdminModule],
})
export class AppModule {}
