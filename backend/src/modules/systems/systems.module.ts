import { Module } from '@nestjs/common';
import { SystemsService } from './systems.service';

@Module({
  providers: [SystemsService],
  exports: [SystemsService],
})
export class SystemsModule {}
