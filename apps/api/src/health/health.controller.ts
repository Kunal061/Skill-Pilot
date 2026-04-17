import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  liveness() {
    return this.healthService.checkLiveness();
  }

  @Get('readiness')
  async readiness() {
    const result = await this.healthService.checkReadiness();
    if (result.database === 'down') {
      throw new ServiceUnavailableException(result);
    }

    return result;
  }
}
