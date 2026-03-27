import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { SkipAudit } from './modules/audit/decorators/skip-audit.decorator';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  @SkipAudit()
  getHealth() {
    return this.appService.getHealth();
  }
}
