import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/database/prisma.service';

@Injectable()
export class HealthService {
  constructor(private readonly prisma: PrismaService) {}

  async checkReadiness() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return {
        status: 'ok',
        database: 'up',
      } as const;
    } catch {
      return {
        status: 'degraded',
        database: 'down',
      } as const;
    }
  }

  checkLiveness() {
    return {
      status: 'ok',
    } as const;
  }
}
