import { Injectable } from '@nestjs/common';
import { CvAnalysisPayload } from '@skillpilot/shared-types';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '@/database/prisma.service';

@Injectable()
export class RoadmapService {
  constructor(private readonly prisma: PrismaService) {}

  async upsertFromN8n(applicationId: string, payload: CvAnalysisPayload, tx?: Prisma.TransactionClient) {
    if (!payload.roadmap) {
      return null;
    }

    const db: Prisma.TransactionClient | PrismaClient = tx ?? this.prisma;

    const roadmap = await db.roadmap.upsert({
      where: { applicationId },
      update: {
        title: payload.roadmap.title,
        summary: payload.roadmap.summary,
        readinessScore: payload.roadmap.readinessScore,
        estimatedWeeks: payload.roadmap.estimatedWeeks,
      },
      create: {
        applicationId,
        title: payload.roadmap.title,
        summary: payload.roadmap.summary,
        readinessScore: payload.roadmap.readinessScore,
        estimatedWeeks: payload.roadmap.estimatedWeeks,
      },
    });

    await db.roadmapTopic.deleteMany({ where: { roadmapId: roadmap.id } });

    if (payload.roadmap.topics.length > 0) {
      await db.roadmapTopic.createMany({
        data: payload.roadmap.topics.map((topic, index) => ({
          roadmapId: roadmap.id,
          title: topic.title,
          category: topic.category ?? undefined,
          difficulty: topic.difficulty ?? undefined,
          priority: topic.priority ?? undefined,
          status: topic.status ?? undefined,
          estimatedHours: topic.estimatedHours ?? undefined,
          reason: topic.reason ?? undefined,
          sortOrder: topic.sortOrder ?? index + 1,
        })),
      });
    }

    return roadmap;
  }
}
