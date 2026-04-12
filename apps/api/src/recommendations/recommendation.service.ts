import { Injectable } from '@nestjs/common';
import { CvAnalysisPayload } from '@skillpilot/shared-types';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';

@Injectable()
export class RecommendationService {
  constructor(private readonly prisma: PrismaService) {}

  async replaceFromN8n(applicationId: string, payload: CvAnalysisPayload, tx?: Prisma.TransactionClient) {
    const db: Prisma.TransactionClient | PrismaClient = tx ?? this.prisma;

    await db.recommendation.deleteMany({ where: { applicationId } });

    if (!payload.recommendation) {
      return [];
    }

    const recommendation = await db.recommendation.create({
      data: {
        applicationId,
        topicTitle: payload.recommendation.topicTitle,
        reason: payload.recommendation.reason ?? undefined,
        score: payload.recommendation.score ?? undefined,
        type: payload.recommendation.type ?? undefined,
      },
    });

    return [recommendation];
  }
}
