import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AccessKey,
  PolicyTemplate,
  System,
  Tenant,
  User,
} from '../../database/entities';
import { MinioModule } from '../minio/minio.module';
import { AccessKeysController } from './access-keys.controller';
import { AccessKeysService } from './keys.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([AccessKey, System, Tenant, PolicyTemplate, User]),
    MinioModule,
  ],
  controllers: [AccessKeysController],
  providers: [AccessKeysService],
  exports: [AccessKeysService],
})
export class KeysModule {}
